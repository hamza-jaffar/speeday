<?php

declare(strict_types=1);

namespace Service\Messaging;

/**
 * Provider abstraction for WhatsApp OTP delivery.
 * Reads credentials strictly from environment variables.
 * Never logs or exposes plaintext OTPs.
 */
interface WhatsAppOtpProviderInterface
{
    public function isConfigured(): bool;

    /**
     * @return array{status: string, message_id: ?string, error: ?string}
     */
    public function sendOtp(string $recipientPhone, string $otp, string $returnReference): array;
}
