<?php

declare(strict_types=1);

namespace Service\Shipment;

use Database;
use DomainException;
use PDO;
use Service\Notification\NotificationService;
use Throwable;

class ShipmentService
{
    public const STATUSES = [
        'pending',
        'booked',
        'pickup_requested',
        'picked_up',
        'in_transit',
        'out_for_delivery',
        'delivered',
        'delivery_failed',
        'returned',
        'cancelled',
    ];

    public function __construct(private Database $db) {}

    public function calculateCharges(array $data): array
    {
        $weight = max(0.01, (float) ($data['weight'] ?? 1));
        $pickupCity = strtolower(trim((string) ($data['pickup_city'] ?? '')));
        $deliveryCity = strtolower(trim((string) ($data['delivery_city'] ?? '')));
        $paymentType = strtolower(trim((string) ($data['payment_type'] ?? 'cod')));
        $codAmount = $paymentType === 'cod' ? max(0.0, (float) ($data['cod_amount'] ?? 0)) : 0.0;
        $declaredValue = max(0.0, (float) ($data['declared_value'] ?? 0));

        // Base rate: PKR 180 for first 1kg + PKR 60 per additional kg
        $baseShipping = 180.0 + max(0.0, $weight - 1.0) * 60.0;
        $interCityFee = ($pickupCity !== '' && $deliveryCity !== '' && $pickupCity !== $deliveryCity) ? 50.0 : 0.0;
        $shippingCharges = round($baseShipping + $interCityFee, 2);

        // 10% fuel surcharge on shipping charges
        $fuelCharges = round($shippingCharges * 0.10, 2);

        // COD handling fee (2%) + insurance (1% of declared value)
        $codFee = $paymentType === 'cod' ? round($codAmount * 0.02, 2) : 0.0;
        $insuranceFee = $declaredValue > 0 ? round($declaredValue * 0.01, 2) : 0.0;
        $otherCharges = round($codFee + $insuranceFee, 2);

        $totalCharges = round($shippingCharges + $fuelCharges + $otherCharges, 2);

        return [
            'shipping_charges' => $shippingCharges,
            'fuel_charges' => $fuelCharges,
            'other_charges' => $otherCharges,
            'total_charges' => $totalCharges,
            'currency' => 'PKR',
        ];
    }

    public function list(int $merchantId, array $filters = []): array
    {
        $pdo = $this->db->pdo();

        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($filters['per_page'] ?? 15)));
        $offset = ($page - 1) * $perPage;

        $where = ['merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['status']) && in_array($filters['status'], self::STATUSES, true)) {
            $where[] = 'status = :status';
            $params['status'] = $filters['status'];
        }

        if (!empty($filters['payment_type']) && in_array($filters['payment_type'], ['cod', 'prepaid'], true)) {
            $where[] = 'payment_type = :payment_type';
            $params['payment_type'] = $filters['payment_type'];
        }

        if (!empty($filters['delivery_city'])) {
            $where[] = 'delivery_city LIKE :delivery_city';
            $params['delivery_city'] = '%' . trim((string) $filters['delivery_city']) . '%';
        }

        if (!empty($filters['date_from'])) {
            $where[] = 'DATE(created_at) >= :date_from';
            $params['date_from'] = $filters['date_from'];
        }

        if (!empty($filters['date_to'])) {
            $where[] = 'DATE(created_at) <= :date_to';
            $params['date_to'] = $filters['date_to'];
        }

        if (!empty($filters['search'])) {
            $where[] = '(tracking_number LIKE :search_tn OR order_reference LIKE :search_or OR receiver_name LIKE :search_rn OR receiver_phone LIKE :search_rp OR delivery_city LIKE :search_dc)';
            $searchVal = '%' . trim((string) $filters['search']) . '%';
            $params['search_tn'] = $searchVal;
            $params['search_or'] = $searchVal;
            $params['search_rn'] = $searchVal;
            $params['search_rp'] = $searchVal;
            $params['search_dc'] = $searchVal;
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM shipments WHERE {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT * FROM shipments WHERE {$whereSql} ORDER BY created_at DESC, id DESC LIMIT :limit OFFSET :offset";
        $stmt = $pdo->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = array_map([$this, 'formatShipment'], $stmt->fetchAll(PDO::FETCH_ASSOC));

        // Summary counts across all shipments for this merchant
        $summaryStmt = $pdo->prepare(
            'SELECT status, COUNT(*) AS cnt FROM shipments WHERE merchant_id = :merchant_id GROUP BY status'
        );
        $summaryStmt->execute(['merchant_id' => $merchantId]);
        $statusCounts = array_fill_keys(self::STATUSES, 0);
        $totalAll = 0;
        foreach ($summaryStmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $statusCounts[$row['status']] = (int) $row['cnt'];
            $totalAll += (int) $row['cnt'];
        }
        $statusCounts['all'] = $totalAll;

        return [
            'shipments' => $items,
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
            'summary' => $statusCounts,
        ];
    }

    public function getById(int $merchantId, int $shipmentId): ?array
    {
        $record = $this->db->fetchOne(
            'SELECT * FROM shipments WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$shipmentId, $merchantId]
        );

        if ($record === null) {
            return null;
        }

        return $this->loadShipmentDetail($merchantId, $record);
    }

    public function getByTrackingNumber(int $merchantId, string $trackingNumber): ?array
    {
        $record = $this->db->fetchOne(
            'SELECT * FROM shipments WHERE tracking_number = ? AND merchant_id = ? LIMIT 1',
            [trim($trackingNumber), $merchantId]
        );

        if ($record === null) {
            return null;
        }

        return $this->loadShipmentDetail($merchantId, $record);
    }

    private function loadShipmentDetail(int $merchantId, array $record): array
    {
        $pdo = $this->db->pdo();
        $shipmentId = (int) $record['id'];

        $eventsStmt = $pdo->prepare(
            'SELECT * FROM shipment_events WHERE shipment_id = :shipment_id AND merchant_id = :merchant_id ORDER BY event_time DESC, id DESC'
        );
        $eventsStmt->execute([
            'shipment_id' => $shipmentId,
            'merchant_id' => $merchantId,
        ]);

        $pickupsStmt = $pdo->prepare(
            'SELECT pr.* FROM pickup_requests pr
             INNER JOIN pickup_request_shipments prs ON prs.pickup_request_id = pr.id
             WHERE prs.shipment_id = :shipment_id AND pr.merchant_id = :merchant_id
             ORDER BY pr.created_at DESC'
        );
        $pickupsStmt->execute([
            'shipment_id' => $shipmentId,
            'merchant_id' => $merchantId,
        ]);

        $returnsStmt = $pdo->prepare(
            'SELECT * FROM shipment_returns WHERE shipment_id = :shipment_id AND merchant_id = :merchant_id ORDER BY created_at DESC'
        );
        $returnsStmt->execute([
            'shipment_id' => $shipmentId,
            'merchant_id' => $merchantId,
        ]);

        return [
            'shipment' => $this->formatShipment($record),
            'events' => $eventsStmt->fetchAll(PDO::FETCH_ASSOC),
            'pickups' => $pickupsStmt->fetchAll(PDO::FETCH_ASSOC),
            'returns' => $returnsStmt->fetchAll(PDO::FETCH_ASSOC),
        ];
    }

    /**
     * @throws Throwable
     */
    public function create(int $merchantId, int $userId, array $data): array
    {
        $charges = $this->calculateCharges($data);
        $trackingNumber = $this->generateTrackingNumber();
        $paymentType = strtolower(trim((string) ($data['payment_type'] ?? 'cod')));
        $codAmount = $paymentType === 'cod' ? round((float) ($data['cod_amount'] ?? 0), 2) : 0.00;
        $status = ($data['status'] ?? 'pending') === 'booked' ? 'booked' : 'pending';

        $weight = isset($data['weight']) && $data['weight'] !== '' && $data['weight'] !== null
            ? round((float) $data['weight'], 2)
            : 1.00;

        return $this->db->transaction(function (Database $db) use ($merchantId, $userId, $data, $charges, $trackingNumber, $paymentType, $codAmount, $status, $weight) {
            $shipmentId = (int) $db->insert(
                'INSERT INTO shipments (
                    merchant_id, created_by_user_id, tracking_number, order_reference,
                    sender_name, sender_phone, pickup_address, pickup_city,
                    receiver_name, receiver_phone, receiver_alternate_phone, delivery_address, delivery_city, delivery_instructions,
                    parcel_description, quantity, weight, length, width, height, declared_value,
                    payment_type, cod_amount,
                    shipping_charges, fuel_charges, other_charges, total_charges, currency, status
                ) VALUES (
                    :merchant_id, :created_by_user_id, :tracking_number, :order_reference,
                    :sender_name, :sender_phone, :pickup_address, :pickup_city,
                    :receiver_name, :receiver_phone, :receiver_alternate_phone, :delivery_address, :delivery_city, :delivery_instructions,
                    :parcel_description, :quantity, :weight, :length, :width, :height, :declared_value,
                    :payment_type, :cod_amount,
                    :shipping_charges, :fuel_charges, :other_charges, :total_charges, :currency, :status
                )',
                [
                    'merchant_id' => $merchantId,
                    'created_by_user_id' => $userId,
                    'tracking_number' => $trackingNumber,
                    'order_reference' => $this->nullableTrim($data['order_reference'] ?? null),
                    'sender_name' => trim((string) $data['sender_name']),
                    'sender_phone' => trim((string) $data['sender_phone']),
                    'pickup_address' => trim((string) $data['pickup_address']),
                    'pickup_city' => trim((string) $data['pickup_city']),
                    'receiver_name' => trim((string) $data['receiver_name']),
                    'receiver_phone' => trim((string) $data['receiver_phone']),
                    'receiver_alternate_phone' => $this->nullableTrim($data['receiver_alternate_phone'] ?? null),
                    'delivery_address' => trim((string) $data['delivery_address']),
                    'delivery_city' => trim((string) $data['delivery_city']),
                    'delivery_instructions' => $this->nullableTrim($data['delivery_instructions'] ?? null),
                    'parcel_description' => $this->nullableTrim($data['parcel_description'] ?? null),
                    'quantity' => (int) ($data['quantity'] ?? 1),
                    'weight' => $weight,
                    'length' => $this->nullableFloat($data['length'] ?? null),
                    'width' => $this->nullableFloat($data['width'] ?? null),
                    'height' => $this->nullableFloat($data['height'] ?? null),
                    'declared_value' => $this->nullableFloat($data['declared_value'] ?? null),
                    'payment_type' => $paymentType,
                    'cod_amount' => $codAmount,
                    'shipping_charges' => $charges['shipping_charges'],
                    'fuel_charges' => $charges['fuel_charges'],
                    'other_charges' => $charges['other_charges'],
                    'total_charges' => $charges['total_charges'],
                    'currency' => $charges['currency'],
                    'status' => $status,
                ]
            );

            $this->recordEvent(
                $db,
                $shipmentId,
                $merchantId,
                $status === 'booked' ? 'shipment_booked' : 'shipment_created',
                $status === 'booked'
                    ? "Shipment {$trackingNumber} created and booked by merchant."
                    : "Shipment {$trackingNumber} created as draft (pending).",
                trim((string) $data['pickup_city']),
                $status,
                'merchant'
            );

            $created = $db->fetchOne('SELECT * FROM shipments WHERE id = ?', [$shipmentId]);
            return $this->formatShipment($created);
        });
    }

    /**
     * @throws Throwable
     */
    public function update(int $merchantId, int $shipmentId, array $data): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM shipments WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$shipmentId, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Shipment not found.', 404);
        }

        if (!in_array($existing['status'], ['pending', 'booked'], true)) {
            throw new DomainException('Only pending or booked shipments can be edited.', 422);
        }

        $charges = $this->calculateCharges($data);
        $paymentType = strtolower(trim((string) ($data['payment_type'] ?? 'cod')));
        $codAmount = $paymentType === 'cod' ? round((float) ($data['cod_amount'] ?? 0), 2) : 0.00;
        $weight = isset($data['weight']) && $data['weight'] !== '' && $data['weight'] !== null
            ? round((float) $data['weight'], 2)
            : round((float) ($existing['weight'] ?? 1.00), 2);

        return $this->db->transaction(function (Database $db) use ($merchantId, $shipmentId, $existing, $data, $charges, $paymentType, $codAmount, $weight) {
            $db->execute(
                'UPDATE shipments SET
                    order_reference = :order_reference,
                    sender_name = :sender_name,
                    sender_phone = :sender_phone,
                    pickup_address = :pickup_address,
                    pickup_city = :pickup_city,
                    receiver_name = :receiver_name,
                    receiver_phone = :receiver_phone,
                    receiver_alternate_phone = :receiver_alternate_phone,
                    delivery_address = :delivery_address,
                    delivery_city = :delivery_city,
                    delivery_instructions = :delivery_instructions,
                    parcel_description = :parcel_description,
                    quantity = :quantity,
                    weight = :weight,
                    length = :length,
                    width = :width,
                    height = :height,
                    declared_value = :declared_value,
                    payment_type = :payment_type,
                    cod_amount = :cod_amount,
                    shipping_charges = :shipping_charges,
                    fuel_charges = :fuel_charges,
                    other_charges = :other_charges,
                    total_charges = :total_charges
                 WHERE id = :id AND merchant_id = :merchant_id',
                [
                    'order_reference' => $this->nullableTrim($data['order_reference'] ?? null),
                    'sender_name' => trim((string) $data['sender_name']),
                    'sender_phone' => trim((string) $data['sender_phone']),
                    'pickup_address' => trim((string) $data['pickup_address']),
                    'pickup_city' => trim((string) $data['pickup_city']),
                    'receiver_name' => trim((string) $data['receiver_name']),
                    'receiver_phone' => trim((string) $data['receiver_phone']),
                    'receiver_alternate_phone' => $this->nullableTrim($data['receiver_alternate_phone'] ?? null),
                    'delivery_address' => trim((string) $data['delivery_address']),
                    'delivery_city' => trim((string) $data['delivery_city']),
                    'delivery_instructions' => $this->nullableTrim($data['delivery_instructions'] ?? null),
                    'parcel_description' => $this->nullableTrim($data['parcel_description'] ?? null),
                    'quantity' => (int) ($data['quantity'] ?? 1),
                    'weight' => $weight,
                    'length' => $this->nullableFloat($data['length'] ?? null),
                    'width' => $this->nullableFloat($data['width'] ?? null),
                    'height' => $this->nullableFloat($data['height'] ?? null),
                    'declared_value' => $this->nullableFloat($data['declared_value'] ?? null),
                    'payment_type' => $paymentType,
                    'cod_amount' => $codAmount,
                    'shipping_charges' => $charges['shipping_charges'],
                    'fuel_charges' => $charges['fuel_charges'],
                    'other_charges' => $charges['other_charges'],
                    'total_charges' => $charges['total_charges'],
                    'id' => $shipmentId,
                    'merchant_id' => $merchantId,
                ]
            );

            $this->recordEvent(
                $db,
                $shipmentId,
                $merchantId,
                'shipment_updated',
                "Shipment {$existing['tracking_number']} details updated by merchant.",
                trim((string) $data['pickup_city']),
                $existing['status'],
                'merchant'
            );

            $updated = $db->fetchOne('SELECT * FROM shipments WHERE id = ?', [$shipmentId]);
            return $this->formatShipment($updated);
        });
    }

    /**
     * @throws Throwable
     */
    public function book(int $merchantId, int $shipmentId): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM shipments WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$shipmentId, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Shipment not found.', 404);
        }

        if ($existing['status'] !== 'pending') {
            throw new DomainException('Only pending shipments can be booked.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $shipmentId, $existing) {
            $db->execute(
                "UPDATE shipments SET status = 'booked' WHERE id = ? AND merchant_id = ?",
                [$shipmentId, $merchantId]
            );

            $this->recordEvent(
                $db,
                $shipmentId,
                $merchantId,
                'shipment_booked',
                "Shipment {$existing['tracking_number']} confirmed and booked.",
                $existing['pickup_city'],
                'booked',
                'merchant'
            );

            $updated = $db->fetchOne('SELECT * FROM shipments WHERE id = ?', [$shipmentId]);
            return $this->formatShipment($updated);
        });
    }

    /**
     * @throws Throwable
     */
    public function cancel(int $merchantId, int $shipmentId, ?string $reason = null): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM shipments WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$shipmentId, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Shipment not found.', 404);
        }

        if (!in_array($existing['status'], ['pending', 'booked', 'pickup_requested'], true)) {
            throw new DomainException('This shipment can no longer be cancelled.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $shipmentId, $existing, $reason) {
            $db->execute(
                "UPDATE shipments SET status = 'cancelled' WHERE id = ? AND merchant_id = ?",
                [$shipmentId, $merchantId]
            );

            // Automatically remove cancelled shipment from any assigned load sheet
            $removedFromLoadSheet = LoadSheetService::removeShipmentFromLoadSheets($db, $merchantId, $shipmentId);

            $desc = "Shipment {$existing['tracking_number']} cancelled by merchant.";
            if ($removedFromLoadSheet !== null) {
                $desc .= " Automatically removed from load sheet {$removedFromLoadSheet}.";
            }
            if ($reason !== null && trim($reason) !== '') {
                $desc .= ' Reason: ' . trim($reason);
            }

            $this->recordEvent(
                $db,
                $shipmentId,
                $merchantId,
                'shipment_cancelled',
                $desc,
                $existing['pickup_city'],
                'cancelled',
                'merchant'
            );

            $updated = $db->fetchOne('SELECT * FROM shipments WHERE id = ?', [$shipmentId]);
            return $this->formatShipment($updated);
        });
    }

    /**
     * @throws Throwable
     */
    public function delete(int $merchantId, int $shipmentId): void
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM shipments WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$shipmentId, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Shipment not found.', 404);
        }

        if (!in_array($existing['status'], ['pending', 'cancelled'], true)) {
            throw new DomainException('Only pending or cancelled shipments can be deleted.', 422);
        }

        $hasPickup = $this->db->fetchOne(
            'SELECT id FROM pickup_request_shipments WHERE shipment_id = ? LIMIT 1',
            [$shipmentId]
        );
        if ($hasPickup !== null) {
            throw new DomainException('Cannot delete a shipment linked to a pickup request.', 422);
        }

        $hasReturn = $this->db->fetchOne(
            'SELECT id FROM shipment_returns WHERE shipment_id = ? LIMIT 1',
            [$shipmentId]
        );
        if ($hasReturn !== null) {
            throw new DomainException('Cannot delete a shipment linked to a return request.', 422);
        }

        $this->db->transaction(function (Database $db) use ($merchantId, $shipmentId) {
            $db->execute(
                'DELETE FROM shipment_events WHERE shipment_id = ? AND merchant_id = ?',
                [$shipmentId, $merchantId]
            );
            $db->execute(
                'DELETE FROM shipments WHERE id = ? AND merchant_id = ?',
                [$shipmentId, $merchantId]
            );
        });
    }

    public function recordEvent(
        Database $db,
        int $shipmentId,
        int $merchantId,
        string $eventType,
        string $description,
        ?string $location,
        string $status,
        string $source = 'merchant'
    ): void {
        $db->insert(
            'INSERT INTO shipment_events (
                shipment_id, merchant_id, event_type, description, location, status, event_source, event_time
            ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())',
            [$shipmentId, $merchantId, $eventType, $description, $location, $status, $source]
        );

        (new NotificationService($db))->notifyShipmentEvent(
            $db,
            $shipmentId,
            $merchantId,
            $eventType,
            $status,
            $description
        );
    }

    private function generateTrackingNumber(): string
    {
        for ($i = 0; $i < 5; $i++) {
            $candidate = 'SPD-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
            $exists = $this->db->fetchOne(
                'SELECT id FROM shipments WHERE tracking_number = ? LIMIT 1',
                [$candidate]
            );
            if ($exists === null) {
                return $candidate;
            }
        }

        return 'SPD-' . date('YmdHis') . '-' . strtoupper(bin2hex(random_bytes(2)));
    }

    private function formatShipment(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'merchant_id' => (int) $row['merchant_id'],
            'created_by_user_id' => (int) $row['created_by_user_id'],
            'tracking_number' => $row['tracking_number'],
            'order_reference' => $row['order_reference'],
            'sender_name' => $row['sender_name'],
            'sender_phone' => $row['sender_phone'],
            'pickup_address' => $row['pickup_address'],
            'pickup_city' => $row['pickup_city'],
            'receiver_name' => $row['receiver_name'],
            'receiver_phone' => $row['receiver_phone'],
            'receiver_alternate_phone' => $row['receiver_alternate_phone'],
            'delivery_address' => $row['delivery_address'],
            'delivery_city' => $row['delivery_city'],
            'delivery_instructions' => $row['delivery_instructions'],
            'parcel_description' => $row['parcel_description'],
            'quantity' => (int) $row['quantity'],
            'weight' => (float) $row['weight'],
            'length' => $row['length'] !== null ? (float) $row['length'] : null,
            'width' => $row['width'] !== null ? (float) $row['width'] : null,
            'height' => $row['height'] !== null ? (float) $row['height'] : null,
            'declared_value' => $row['declared_value'] !== null ? (float) $row['declared_value'] : null,
            'payment_type' => $row['payment_type'],
            'cod_amount' => (float) $row['cod_amount'],
            'shipping_charges' => (float) $row['shipping_charges'],
            'fuel_charges' => (float) $row['fuel_charges'],
            'other_charges' => (float) $row['other_charges'],
            'total_charges' => (float) $row['total_charges'],
            'currency' => $row['currency'],
            'status' => $row['status'],
            'created_at' => $row['created_at'],
            'updated_at' => $row['updated_at'],
        ];
    }

    private function nullableTrim(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $trimmed = trim((string) $value);
        return $trimmed === '' ? null : $trimmed;
    }

    private function nullableFloat(mixed $value): ?float
    {
        if ($value === null || $value === '') {
            return null;
        }
        return round((float) $value, 2);
    }
}
