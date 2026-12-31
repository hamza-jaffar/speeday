<?php

declare(strict_types=1);

namespace Service\Shipment;

use Database;
use DomainException;
use PDO;
use Throwable;

class PickupRequestService
{
    public function __construct(
        private Database $db,
        private ShipmentService $shipmentService
    ) {}

    public function list(int $merchantId): array
    {
        $pdo = $this->db->pdo();

        $stmt = $pdo->prepare(
            'SELECT pr.*,
                    COUNT(prs.shipment_id) AS shipment_count,
                    GROUP_CONCAT(s.tracking_number ORDER BY s.id DESC SEPARATOR ",") AS tracking_numbers
             FROM pickup_requests pr
             LEFT JOIN pickup_request_shipments prs ON prs.pickup_request_id = pr.id
             LEFT JOIN shipments s ON s.id = prs.shipment_id
             WHERE pr.merchant_id = :merchant_id
             GROUP BY pr.id
             ORDER BY pr.created_at DESC, pr.id DESC'
        );
        $stmt->execute(['merchant_id' => $merchantId]);

        return array_map(static function (array $row): array {
            return [
                'id' => (int) $row['id'],
                'merchant_id' => (int) $row['merchant_id'],
                'pickup_reference' => $row['pickup_reference'],
                'pickup_contact_name' => $row['pickup_contact_name'],
                'pickup_phone' => $row['pickup_phone'],
                'pickup_address' => $row['pickup_address'],
                'pickup_city' => $row['pickup_city'],
                'requested_date' => $row['requested_date'],
                'preferred_time' => $row['preferred_time'],
                'total_parcels' => (int) $row['total_parcels'],
                'instructions' => $row['instructions'],
                'status' => $row['status'],
                'rejection_reason' => $row['rejection_reason'],
                'shipment_count' => (int) $row['shipment_count'],
                'tracking_numbers' => !empty($row['tracking_numbers'])
                    ? explode(',', $row['tracking_numbers'])
                    : [],
                'created_at' => $row['created_at'],
                'updated_at' => $row['updated_at'],
            ];
        }, $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    /**
     * @throws Throwable
     */
    public function create(int $merchantId, int $userId, array $data): array
    {
        $shipmentIds = array_values(array_unique(array_map('intval', $data['shipment_ids'] ?? [])));

        if (empty($shipmentIds)) {
            throw new DomainException('Please select at least one shipment.', 422);
        }

        $placeholders = implode(',', array_fill(0, count($shipmentIds), '?'));
        $params = array_merge([$merchantId], $shipmentIds);

        $shipments = $this->db->fetchAll(
            "SELECT * FROM shipments WHERE merchant_id = ? AND id IN ({$placeholders})",
            $params
        );

        if (count($shipments) !== count($shipmentIds)) {
            throw new DomainException('One or more selected shipments were not found.', 404);
        }

        foreach ($shipments as $shipment) {
            if (!in_array($shipment['status'], ['pending', 'booked'], true)) {
                throw new DomainException(
                    "Shipment {$shipment['tracking_number']} cannot be added to a pickup request (current status: {$shipment['status']}).",
                    422
                );
            }
        }

        $totalParcels = array_sum(array_map(static fn(array $s) => (int) $s['quantity'], $shipments));
        $pickupReference = 'PU-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));

        return $this->db->transaction(function (Database $db) use ($merchantId, $userId, $data, $shipments, $totalParcels, $pickupReference) {
            $pickupId = (int) $db->insert(
                'INSERT INTO pickup_requests (
                    merchant_id, requested_by_user_id, pickup_reference,
                    pickup_contact_name, pickup_phone, pickup_address, pickup_city,
                    requested_date, preferred_time, total_parcels, instructions, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $merchantId,
                    $userId,
                    $pickupReference,
                    trim((string) $data['pickup_contact_name']),
                    trim((string) $data['pickup_phone']),
                    trim((string) $data['pickup_address']),
                    trim((string) $data['pickup_city']),
                    $data['requested_date'],
                    !empty($data['preferred_time']) ? trim((string) $data['preferred_time']) : null,
                    $totalParcels,
                    !empty($data['instructions']) ? trim((string) $data['instructions']) : null,
                    'pending',
                ]
            );

            foreach ($shipments as $shipment) {
                $db->insert(
                    'INSERT INTO pickup_request_shipments (pickup_request_id, shipment_id) VALUES (?, ?)',
                    [$pickupId, (int) $shipment['id']]
                );

                $db->execute(
                    "UPDATE shipments SET status = 'pickup_requested' WHERE id = ? AND merchant_id = ?",
                    [(int) $shipment['id'], $merchantId]
                );

                $this->shipmentService->recordEvent(
                    $db,
                    (int) $shipment['id'],
                    $merchantId,
                    'pickup_requested',
                    "Pickup requested ({$pickupReference}) for {$data['requested_date']}.",
                    trim((string) $data['pickup_city']),
                    'pickup_requested',
                    'merchant'
                );
            }

            return $db->fetchOne('SELECT * FROM pickup_requests WHERE id = ?', [$pickupId]);
        });
    }

    /**
     * @throws Throwable
     */
    public function cancel(int $merchantId, int $pickupId): array
    {
        $pickup = $this->db->fetchOne(
            'SELECT * FROM pickup_requests WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$pickupId, $merchantId]
        );

        if ($pickup === null) {
            throw new DomainException('Pickup request not found.', 404);
        }

        if ($pickup['status'] !== 'pending') {
            throw new DomainException('Only pending pickup requests can be cancelled.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $pickupId, $pickup) {
            $db->execute(
                "UPDATE pickup_requests SET status = 'cancelled' WHERE id = ? AND merchant_id = ?",
                [$pickupId, $merchantId]
            );

            $linkedShipments = $db->fetchAll(
                'SELECT s.* FROM shipments s
                 INNER JOIN pickup_request_shipments prs ON prs.shipment_id = s.id
                 WHERE prs.pickup_request_id = ? AND s.merchant_id = ?',
                [$pickupId, $merchantId]
            );

            foreach ($linkedShipments as $shipment) {
                if ($shipment['status'] === 'pickup_requested') {
                    $db->execute(
                        "UPDATE shipments SET status = 'booked' WHERE id = ? AND merchant_id = ?",
                        [(int) $shipment['id'], $merchantId]
                    );

                    $this->shipmentService->recordEvent(
                        $db,
                        (int) $shipment['id'],
                        $merchantId,
                        'pickup_cancelled',
                        "Pickup request {$pickup['pickup_reference']} cancelled. Shipment reverted to booked.",
                        $pickup['pickup_city'],
                        'booked',
                        'merchant'
                    );
                }
            }

            return $db->fetchOne('SELECT * FROM pickup_requests WHERE id = ?', [$pickupId]);
        });
    }
}
