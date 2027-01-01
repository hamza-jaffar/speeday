<?php

declare(strict_types=1);

namespace Service\Shipment;

use Database;
use DomainException;
use Service\Audit\AuditLogService;
use Service\Messaging\EnvWhatsAppOtpProvider;
use Service\Messaging\WhatsAppOtpProviderInterface;
use Service\Notification\NotificationService;
use Throwable;

/**
 * TRUSTED COURIER-SIDE SERVICE for Return Handover OTP Generation, Verification & Proof.
 *
 * Security invariants:
 * - Stores ONLY SHA-256 hash of OTP (never plaintext).
 * - Enforces expiry (10 min), max attempts (5), and resend cooldown (60s).
 * - Invalidates previous OTPs when a new OTP is issued.
 * - Prevents OTP reuse after verification.
 * - Creates immutable handover proof record inside a DB transaction.
 * - Merchants CANNOT invoke verification or mark a return handed over directly.
 */
class ReturnHandoverService
{
    public const OTP_TTL_SECONDS = 600;       // 10 minutes
    public const RESEND_COOLDOWN_SECONDS = 60; // 1 minute
    public const MAX_ATTEMPTS = 5;

    private WhatsAppOtpProviderInterface $provider;
    private AuditLogService $auditService;
    private NotificationService $notificationService;

    public function __construct(
        private Database $db,
        ?WhatsAppOtpProviderInterface $provider = null
    ) {
        $this->provider = $provider ?? new EnvWhatsAppOtpProvider();
        $this->auditService = new AuditLogService($db);
        $this->notificationService = new NotificationService($db);
    }

    /**
     * Fetch immutable handover proof for a merchant-owned return.
     */
    public function getProofForReturn(int $merchantId, int $returnId): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT * FROM return_handover_proofs WHERE return_id = ? AND merchant_id = ? LIMIT 1',
            [$returnId, $merchantId]
        );
        if ($row === null) {
            return null;
        }

        return [
            'id' => (int) $row['id'],
            'return_id' => (int) $row['return_id'],
            'receipt_number' => (string) $row['receipt_number'],
            'received_by' => (string) $row['received_by'],
            'recipient_contact_masked' => (string) $row['recipient_contact_masked'],
            'branch_location' => (string) $row['branch_location'],
            'authorized_source' => (string) $row['authorized_source'],
            'handover_at' => $row['handover_at'],
        ];
    }

    /**
     * TRUSTED COURIER OPERATION — Issue a new handover OTP for an eligible return (`received` at branch).
     *
     * @throws Throwable
     */
    public function issueOtp(int $returnId, string $recipientPhone): array
    {
        return $this->db->transaction(function (Database $db) use ($returnId, $recipientPhone) {
            $ret = $db->fetchOne(
                'SELECT sr.*, s.tracking_number
                 FROM shipment_returns sr
                 INNER JOIN shipments s ON s.id = sr.shipment_id
                 WHERE sr.id = ?
                 FOR UPDATE',
                [$returnId]
            );

            if ($ret === null) {
                throw new DomainException('Return shipment not found.', 404);
            }

            if ((string) $ret['status'] !== 'received') {
                throw new DomainException('Return handover OTP can only be issued when the return is received at the handover branch.', 422);
            }

            $existingProof = $db->fetchOne(
                'SELECT id FROM return_handover_proofs WHERE return_id = ? LIMIT 1',
                [$returnId]
            );
            if ($existingProof !== null) {
                throw new DomainException('This return has already been handed over.', 409);
            }

            // Enforce resend cooldown
            $latestOtp = $db->fetchOne(
                'SELECT last_sent_at FROM return_handover_otps
                 WHERE return_id = ? AND invalidated_at IS NULL AND consumed_at IS NULL
                 ORDER BY id DESC LIMIT 1',
                [$returnId]
            );
            if ($latestOtp !== null) {
                $elapsed = time() - strtotime((string) $latestOtp['last_sent_at']);
                if ($elapsed < self::RESEND_COOLDOWN_SECONDS) {
                    $wait = self::RESEND_COOLDOWN_SECONDS - $elapsed;
                    throw new DomainException("Please wait {$wait} seconds before requesting a new OTP.", 429);
                }
            }

            // Invalidate all previous active OTPs
            $db->execute(
                'UPDATE return_handover_otps
                 SET invalidated_at = NOW()
                 WHERE return_id = ? AND invalidated_at IS NULL AND consumed_at IS NULL',
                [$returnId]
            );

            $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            $otpHash = hash('sha256', $otp);
            $maskedPhone = $this->maskPhone($recipientPhone);
            $merchantId = (int) $ret['merchant_id'];
            $expiresAt = date('Y-m-d H:i:s', time() + self::OTP_TTL_SECONDS);

            $delivery = $this->provider->sendOtp($recipientPhone, $otp, (string) $ret['return_reference']);

            $otpId = (int) $db->insert(
                'INSERT INTO return_handover_otps (
                    return_id, merchant_id, otp_hash, recipient_phone_masked,
                    delivery_channel, delivery_status, provider_message_id,
                    attempts, max_attempts, expires_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)',
                [
                    $returnId,
                    $merchantId,
                    $otpHash,
                    $maskedPhone,
                    'whatsapp',
                    $delivery['status'],
                    $delivery['message_id'],
                    self::MAX_ATTEMPTS,
                    $expiresAt,
                ]
            );

            $this->auditService->log(
                action: 'return_handover_otp_issued',
                module: 'return',
                description: "Issued handover OTP for return {$ret['return_reference']} ({$delivery['status']})",
                entityType: 'shipment_return',
                entityId: $returnId,
                newValues: ['otp_id' => $otpId, 'delivery_status' => $delivery['status'], 'expires_at' => $expiresAt],
                merchantId: $merchantId
            );

            return [
                'otp_id' => $otpId,
                'recipient_phone_masked' => $maskedPhone,
                'delivery_status' => $delivery['status'],
                'expires_at' => $expiresAt,
                'provider_configured' => $this->provider->isConfigured(),
            ];
        });
    }

    /**
     * TRUSTED COURIER OPERATION — Verify OTP and record immutable handover proof.
     *
     * @throws Throwable
     */
    public function verifyOtpAndConfirmHandover(
        int $returnId,
        string $submittedOtp,
        string $receivedBy,
        string $branchLocation,
        string $authorizedSource = 'courier_branch'
    ): array {
        $receivedBy = trim($receivedBy);
        $branchLocation = trim($branchLocation);
        if ($receivedBy === '' || $branchLocation === '') {
            throw new DomainException('Recipient name and branch location are required.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($returnId, $submittedOtp, $receivedBy, $branchLocation, $authorizedSource) {
            $ret = $db->fetchOne(
                'SELECT sr.*, s.tracking_number
                 FROM shipment_returns sr
                 INNER JOIN shipments s ON s.id = sr.shipment_id
                 WHERE sr.id = ?
                 FOR UPDATE',
                [$returnId]
            );
            if ($ret === null) {
                throw new DomainException('Return shipment not found.', 404);
            }

            if ((string) $ret['status'] !== 'received') {
                throw new DomainException('Return is not eligible for handover verification.', 422);
            }

            $existingProof = $db->fetchOne('SELECT id FROM return_handover_proofs WHERE return_id = ? LIMIT 1', [$returnId]);
            if ($existingProof !== null) {
                throw new DomainException('Return handover has already been verified and completed.', 409);
            }

            $otpRow = $db->fetchOne(
                'SELECT * FROM return_handover_otps
                 WHERE return_id = ? AND invalidated_at IS NULL AND consumed_at IS NULL
                 ORDER BY id DESC LIMIT 1
                 FOR UPDATE',
                [$returnId]
            );
            if ($otpRow === null) {
                throw new DomainException('No active OTP found. Please issue a new OTP.', 422);
            }

            $otpId = (int) $otpRow['id'];
            if (strtotime((string) $otpRow['expires_at']) <= time()) {
                throw new DomainException('OTP has expired. Please issue a new OTP.', 422);
            }

            if ((int) $otpRow['attempts'] >= (int) $otpRow['max_attempts']) {
                $db->execute('UPDATE return_handover_otps SET invalidated_at = NOW() WHERE id = ?', [$otpId]);
                throw new DomainException('Maximum verification attempts exceeded. Please issue a new OTP.', 429);
            }

            $candidateHash = hash('sha256', trim($submittedOtp));
            if (!hash_equals((string) $otpRow['otp_hash'], $candidateHash)) {
                $nextAttempts = (int) $otpRow['attempts'] + 1;
                $db->execute(
                    'UPDATE return_handover_otps SET attempts = ?, invalidated_at = IF(? >= max_attempts, NOW(), invalidated_at) WHERE id = ?',
                    [$nextAttempts, $nextAttempts, $otpId]
                );
                throw new DomainException('Invalid OTP code.', 422);
            }

            $merchantId = (int) $ret['merchant_id'];
            $receiptNumber = 'RHP-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));

            $db->execute(
                'UPDATE return_handover_otps SET consumed_at = NOW(), attempts = attempts + 1 WHERE id = ?',
                [$otpId]
            );

            $db->insert(
                'INSERT INTO return_handover_proofs (
                    return_id, merchant_id, otp_verification_id, receipt_number,
                    received_by, recipient_contact_masked, branch_location, authorized_source
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $returnId,
                    $merchantId,
                    $otpId,
                    $receiptNumber,
                    mb_substr($receivedBy, 0, 150),
                    (string) $otpRow['recipient_phone_masked'],
                    mb_substr($branchLocation, 0, 150),
                    mb_substr($authorizedSource, 0, 80),
                ]
            );

            $db->execute(
                'UPDATE shipment_returns SET completed_at = NOW() WHERE id = ?',
                [$returnId]
            );

            (new ShipmentService($db))->recordEvent(
                $db,
                (int) $ret['shipment_id'],
                $merchantId,
                'return_handed_over',
                "Return {$ret['return_reference']} handed over to {$receivedBy} at {$branchLocation} (Receipt: {$receiptNumber}).",
                $branchLocation,
                'returned',
                'courier'
            );

            $this->auditService->log(
                action: 'return_handover_verified',
                module: 'return',
                description: "Verified OTP handover for {$ret['return_reference']} (Receipt: {$receiptNumber})",
                entityType: 'shipment_return',
                entityId: $returnId,
                newValues: ['receipt_number' => $receiptNumber, 'received_by' => $receivedBy, 'branch_location' => $branchLocation],
                merchantId: $merchantId
            );

            return $this->getProofForReturn($merchantId, $returnId);
        });
    }

    private function maskPhone(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';
        if (strlen($digits) <= 4) {
            return '****';
        }
        return str_repeat('*', max(0, strlen($digits) - 4)) . substr($digits, -4);
    }
}
