<?php

declare(strict_types=1);

namespace Service\Messaging;

class EnvWhatsAppOtpProvider implements WhatsAppOtpProviderInterface
{
    private string $apiUrl;
    private string $apiToken;
    private int $timeout;

    public function __construct()
    {
        $this->apiUrl = trim((string) ($_ENV['WHATSAPP_API_URL'] ?? ''));
        $this->apiToken = trim((string) ($_ENV['WHATSAPP_API_TOKEN'] ?? ''));
        $this->timeout = max(3, (int) ($_ENV['WHATSAPP_TIMEOUT'] ?? 10));
    }

    public function isConfigured(): bool
    {
        return $this->apiUrl !== '' && $this->apiToken !== '';
    }

    public function sendOtp(string $recipientPhone, string $otp, string $returnReference): array
    {
        if (!$this->isConfigured()) {
            return [
                'status' => 'not_configured',
                'message_id' => null,
                'error' => 'WhatsApp provider credentials are not configured.',
            ];
        }

        $payload = json_encode([
            'to' => $recipientPhone,
            'type' => 'otp',
            'template' => 'speeday_return_handover_otp',
            'parameters' => [
                'otp' => $otp,
                'return_reference' => $returnReference,
            ],
        ]);

        $context = stream_context_create([
            'http' => [
                'method' => 'POST',
                'header' => "Content-Type: application/json\r\nAuthorization: Bearer {$this->apiToken}\r\n",
                'content' => $payload,
                'timeout' => $this->timeout,
                'ignore_errors' => true,
            ],
        ]);

        $response = @file_get_contents($this->apiUrl, false, $context);
        if ($response === false) {
            return [
                'status' => 'failed',
                'message_id' => null,
                'error' => 'Failed to reach WhatsApp provider.',
            ];
        }

        $decoded = json_decode($response, true);
        return [
            'status' => 'sent',
            'message_id' => is_array($decoded) ? ($decoded['message_id'] ?? null) : null,
            'error' => null,
        ];
    }
}
