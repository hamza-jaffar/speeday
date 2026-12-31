<?php

declare(strict_types=1);

namespace Service\Shipment;

use Database;
use DomainException;
use PDO;
use Throwable;

class ShipmentReturnService
{
    public function __construct(
        private Database $db,
        private ShipmentService $shipmentService
    ) {}

    public function list(int $merchantId): array
    {
        $stmt = $this->db->pdo()->prepare(
            'SELECT sr.*,
                    s.tracking_number,
                    s.receiver_name,
                    s.delivery_city,
                    s.cod_amount,
                    s.status AS shipment_status
             FROM shipment_returns sr
             INNER JOIN shipments s ON s.id = sr.shipment_id
             WHERE sr.merchant_id = :merchant_id
             ORDER BY sr.created_at DESC, sr.id DESC'
        );
        $stmt->execute(['merchant_id' => $merchantId]);

        return array_map(static function (array $row): array {
            return [
                'id' => (int) $row['id'],
                'shipment_id' => (int) $row['shipment_id'],
                'merchant_id' => (int) $row['merchant_id'],
                'return_reference' => $row['return_reference'],
                'return_type' => $row['return_type'],
                'reason' => $row['reason'],
                'status' => $row['status'],
                'requested_at' => $row['requested_at'],
                'completed_at' => $row['completed_at'],
                'tracking_number' => $row['tracking_number'],
                'receiver_name' => $row['receiver_name'],
                'delivery_city' => $row['delivery_city'],
                'cod_amount' => (float) $row['cod_amount'],
                'shipment_status' => $row['shipment_status'],
            ];
        }, $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    /**
     * @throws Throwable
     */
    public function create(int $merchantId, int $userId, array $data): array
    {
        $shipmentId = (int) $data['shipment_id'];

        $shipment = $this->db->fetchOne(
            'SELECT * FROM shipments WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$shipmentId, $merchantId]
        );

        if ($shipment === null) {
            throw new DomainException('Shipment not found.', 404);
        }

        if (!in_array($shipment['status'], ['in_transit', 'out_for_delivery', 'delivered', 'delivery_failed'], true)) {
            throw new DomainException(
                "Return cannot be requested for a shipment in '{$shipment['status']}' status.",
                422
            );
        }

        $activeReturn = $this->db->fetchOne(
            "SELECT id FROM shipment_returns WHERE shipment_id = ? AND status IN ('requested', 'approved', 'in_transit') LIMIT 1",
            [$shipmentId]
        );

        if ($activeReturn !== null) {
            throw new DomainException('An active return request already exists for this shipment.', 409);
        }

        $returnReference = 'RET-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
        $returnType = ($data['return_type'] ?? 'merchant_requested') === 'rto' ? 'rto' : 'merchant_requested';

        return $this->db->transaction(function (Database $db) use ($merchantId, $userId, $shipmentId, $shipment, $returnReference, $returnType, $data) {
            $returnId = (int) $db->insert(
                'INSERT INTO shipment_returns (
                    shipment_id, merchant_id, requested_by_user_id, return_reference, return_type, reason, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [
                    $shipmentId,
                    $merchantId,
                    $userId,
                    $returnReference,
                    $returnType,
                    trim((string) $data['reason']),
                    'requested',
                ]
            );

            $this->shipmentService->recordEvent(
                $db,
                $shipmentId,
                $merchantId,
                'return_requested',
                "Return requested ({$returnReference}): " . trim((string) $data['reason']),
                $shipment['delivery_city'],
                $shipment['status'],
                'merchant'
            );

            return $db->fetchOne('SELECT * FROM shipment_returns WHERE id = ?', [$returnId]);
        });
    }

    /**
     * @throws Throwable
     */
    public function cancel(int $merchantId, int $returnId): array
    {
        $returnRecord = $this->db->fetchOne(
            'SELECT * FROM shipment_returns WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$returnId, $merchantId]
        );

        if ($returnRecord === null) {
            throw new DomainException('Return request not found.', 404);
        }

        if ($returnRecord['status'] !== 'requested') {
            throw new DomainException('Only requested returns can be cancelled.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $returnId, $returnRecord) {
            $db->execute(
                "UPDATE shipment_returns SET status = 'cancelled' WHERE id = ? AND merchant_id = ?",
                [$returnId, $merchantId]
            );

            $shipment = $db->fetchOne('SELECT * FROM shipments WHERE id = ?', [(int) $returnRecord['shipment_id']]);
            if ($shipment !== null) {
                $this->shipmentService->recordEvent(
                    $db,
                    (int) $shipment['id'],
                    $merchantId,
                    'return_cancelled',
                    "Return request {$returnRecord['return_reference']} cancelled by merchant.",
                    $shipment['delivery_city'],
                    $shipment['status'],
                    'merchant'
                );
            }

            return $db->fetchOne('SELECT * FROM shipment_returns WHERE id = ?', [$returnId]);
        });
    }
}
