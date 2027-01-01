<?php

declare(strict_types=1);

namespace Service\Tracking;

use Database;
use DomainException;
use PDO;

/**
 * Privacy-safe public shipment tracking lookup.
 *
 * Strictly returns non-sensitive tracking DTOs without exposing:
 * - merchant financial ledgers or bank details
 * - merchant internal account/user IDs
 * - full sender/receiver phone numbers or street addresses
 * - internal audit logs
 */
class PublicTrackingService
{
    public function __construct(private Database $db) {}

    /**
     * Lookup a single shipment by exact tracking number (CN).
     */
    public function findByTrackingNumber(string $trackingNumber): ?array
    {
        $cn = trim($trackingNumber);
        if ($cn === '' || strlen($cn) > 50) {
            return null;
        }

        $row = $this->db->fetchOne(
            'SELECT id, tracking_number, order_reference, pickup_city, delivery_city,
                    receiver_name, receiver_phone, sender_name, sender_phone,
                    payment_type, status, quantity, weight, created_at, updated_at
             FROM shipments
             WHERE tracking_number = ?
             LIMIT 1',
            [$cn]
        );

        if ($row === null) {
            return null;
        }

        return $this->buildPublicDetail($row);
    }

    /**
     * Search public tracking matches by CN, mobile, receiver name, city, or order reference.
     * Requires at least 3 characters to prevent enumeration.
     */
    public function search(string $query, ?string $city = null): array
    {
        $q = trim($query);
        if (mb_strlen($q) < 3) {
            throw new DomainException('Please enter at least 3 characters to search.', 422);
        }

        // Exact CN match always returns detailed record immediately
        $exact = $this->findByTrackingNumber($q);
        if ($exact !== null) {
            return [
                'exact_match' => true,
                'shipment' => $exact,
                'matches' => [$exact['summary']],
            ];
        }

        $like = '%' . $q . '%';
        $where = ['(tracking_number LIKE :q1 OR receiver_phone LIKE :q2 OR receiver_name LIKE :q3 OR order_reference LIKE :q4 OR delivery_city LIKE :q5)'];
        $params = [
            'q1' => $like,
            'q2' => $like,
            'q3' => $like,
            'q4' => $like,
            'q5' => $like,
        ];

        if ($city !== null && trim($city) !== '') {
            $where[] = 'delivery_city = :city';
            $params['city'] = trim($city);
        }

        $whereSql = implode(' AND ', $where);
        $stmt = $this->db->pdo()->prepare(
            "SELECT id, tracking_number, order_reference, pickup_city, delivery_city,
                    receiver_name, receiver_phone, sender_name, sender_phone,
                    payment_type, status, quantity, weight, created_at, updated_at
             FROM shipments
             WHERE {$whereSql}
             ORDER BY created_at DESC, id DESC
             LIMIT 15"
        );
        $stmt->execute($params);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        if (count($rows) === 1) {
            $detail = $this->buildPublicDetail($rows[0]);
            return [
                'exact_match' => true,
                'shipment' => $detail,
                'matches' => [$detail['summary']],
            ];
        }

        return [
            'exact_match' => false,
            'shipment' => null,
            'matches' => array_map([$this, 'formatSummary'], $rows),
        ];
    }

    private function buildPublicDetail(array $row): array
    {
        $events = $this->db->fetchAll(
            'SELECT id, event_type, description, location, status, event_source, event_time
             FROM shipment_events
             WHERE shipment_id = ?
             ORDER BY event_time ASC, id ASC',
            [(int) $row['id']]
        );

        return [
            'summary' => $this->formatSummary($row),
            'events' => array_map(static fn (array $e): array => [
                'id' => (int) $e['id'],
                'event_type' => (string) $e['event_type'],
                'status' => (string) $e['status'],
                'location' => $e['location'],
                'description' => (string) $e['description'],
                'source' => (string) $e['event_source'],
                'event_time' => $e['event_time'],
            ], $events),
        ];
    }

    private function formatSummary(array $row): array
    {
        return [
            'tracking_number' => (string) $row['tracking_number'],
            'order_reference' => $row['order_reference'],
            'status' => (string) $row['status'],
            'origin_city' => (string) $row['pickup_city'],
            'destination_city' => (string) $row['delivery_city'],
            'sender_name' => $this->maskName((string) $row['sender_name']),
            'sender_phone_masked' => $this->maskPhone((string) $row['sender_phone']),
            'receiver_name' => $this->maskName((string) $row['receiver_name']),
            'receiver_phone_masked' => $this->maskPhone((string) $row['receiver_phone']),
            'payment_type' => (string) $row['payment_type'],
            'quantity' => (int) $row['quantity'],
            'weight' => round((float) $row['weight'], 2),
            'booked_at' => $row['created_at'],
            'updated_at' => $row['updated_at'],
        ];
    }

    private function maskPhone(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';
        if (strlen($digits) <= 4) {
            return '****';
        }
        return str_repeat('*', max(0, strlen($digits) - 4)) . substr($digits, -4);
    }

    private function maskName(string $name): string
    {
        $trimmed = trim($name);
        if (mb_strlen($trimmed) <= 2) {
            return $trimmed;
        }
        $parts = preg_split('/\s+/', $trimmed) ?: [$trimmed];
        $masked = array_map(static function (string $part): string {
            if (mb_strlen($part) <= 2) {
                return $part;
            }
            return mb_substr($part, 0, 2) . str_repeat('*', max(1, min(4, mb_strlen($part) - 2)));
        }, $parts);
        return implode(' ', $masked);
    }
}
