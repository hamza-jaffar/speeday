<?php

declare(strict_types=1);

namespace Service\Mail;

use RuntimeException;

/**
 * Lightweight, zero-dependency SMTP client supporting STARTTLS, implicit SSL,
 * AUTH LOGIN, and multipart plain-text + HTML messages.
 * Also supports MAIL_MAILER=log for safe local development without SMTP credentials.
 */
class SmtpMailer
{
    private array $config;

    public function __construct(?array $mailConfig = null)
    {
        $this->config = $mailConfig ?? (array) config('mail', []);
    }

    /**
     * Send an email using the configured driver (smtp or log).
     *
     * @throws RuntimeException
     */
    public function send(
        string $toEmail,
        string $subject,
        string $htmlBody,
        string $textBody = '',
        string $toName = ''
    ): bool {
        $mailer = strtolower((string) ($this->config['mailer'] ?? 'smtp'));
        $host = trim((string) ($this->config['host'] ?? ''));

        if ($textBody === '') {
            $textBody = trim(strip_tags(str_replace(['<br>', '<br/>', '<br />', '</p>'], "\n", $htmlBody)));
        }

        if ($mailer === 'log' || $host === '') {
            $this->writeToLog($toEmail, $toName, $subject, $textBody, $htmlBody);
            return true;
        }

        return $this->sendViaSmtp($toEmail, $toName, $subject, $htmlBody, $textBody);
    }

    private function sendViaSmtp(
        string $toEmail,
        string $toName,
        string $subject,
        string $htmlBody,
        string $textBody
    ): bool {
        $host = (string) ($this->config['host'] ?? '');
        $port = (int) ($this->config['port'] ?? 587);
        $username = (string) ($this->config['username'] ?? '');
        $password = (string) ($this->config['password'] ?? '');
        $encryption = strtolower((string) ($this->config['encryption'] ?? 'tls'));
        $timeout = max(5, (int) ($this->config['timeout'] ?? 15));

        $fromAddress = (string) ($this->config['from']['address'] ?? 'noreply@speeday.example');
        $fromName = (string) ($this->config['from']['name'] ?? 'SPEEDAY Merchant Portal');

        $remote = ($encryption === 'ssl' ? 'ssl://' : '') . $host . ':' . $port;
        $context = stream_context_create([
            'ssl' => [
                'verify_peer' => true,
                'verify_peer_name' => true,
                'allow_self_signed' => false,
            ],
        ]);

        $socket = @stream_socket_client(
            $remote,
            $errno,
            $errstr,
            $timeout,
            STREAM_CLIENT_CONNECT,
            $context
        );

        if (!is_resource($socket)) {
            throw new RuntimeException("SMTP connection failed ({$errno}): {$errstr}");
        }

        stream_set_timeout($socket, $timeout);

        try {
            $this->expectCode($socket, [220]);

            $ehloHost = $_SERVER['SERVER_NAME'] ?? 'localhost';
            $this->sendCommand($socket, "EHLO {$ehloHost}", [250]);

            if ($encryption === 'tls') {
                $this->sendCommand($socket, 'STARTTLS', [220]);

                $cryptoMethod = STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT;
                if (defined('STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT')) {
                    $cryptoMethod |= STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT;
                }

                if (!@stream_socket_enable_crypto($socket, true, $cryptoMethod)) {
                    throw new RuntimeException('SMTP STARTTLS negotiation failed.');
                }

                $this->sendCommand($socket, "EHLO {$ehloHost}", [250]);
            }

            if ($username !== '' || $password !== '') {
                $this->sendCommand($socket, 'AUTH LOGIN', [334]);
                $this->sendCommand($socket, base64_encode($username), [334]);
                $this->sendCommand($socket, base64_encode($password), [235]);
            }

            $this->sendCommand($socket, "MAIL FROM:<{$fromAddress}>", [250]);
            $this->sendCommand($socket, "RCPT TO:<{$toEmail}>", [250, 251]);
            $this->sendCommand($socket, 'DATA', [354]);

            $payload = $this->buildMimeMessage(
                $fromAddress,
                $fromName,
                $toEmail,
                $toName,
                $subject,
                $htmlBody,
                $textBody
            );

            // Dot-stuff lines beginning with '.' per RFC 5321
            $payload = preg_replace('/^\./m', '..', $payload) ?? $payload;

            $this->writeRaw($socket, $payload . "\r\n.\r\n");
            $this->expectCode($socket, [250]);

            $this->sendCommand($socket, 'QUIT', [221]);
        } finally {
            fclose($socket);
        }

        return true;
    }

    private function buildMimeMessage(
        string $fromAddress,
        string $fromName,
        string $toEmail,
        string $toName,
        string $subject,
        string $htmlBody,
        string $textBody
    ): string {
        $boundary = '=_speeday_' . bin2hex(random_bytes(12));
        $domain = substr(strrchr($fromAddress, '@') ?: '@speeday.local', 1);
        $messageId = '<' . bin2hex(random_bytes(12)) . '@' . $domain . '>';

        $headers = [
            'Date: ' . date('r'),
            'Message-ID: ' . $messageId,
            'From: ' . $this->formatAddress($fromAddress, $fromName),
            'To: ' . $this->formatAddress($toEmail, $toName),
            'Subject: ' . $this->encodeHeader($subject),
            'MIME-Version: 1.0',
            'Content-Type: multipart/alternative; boundary="' . $boundary . '"',
        ];

        $parts = [
            "--{$boundary}",
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            '',
            chunk_split(base64_encode($textBody)),
            "--{$boundary}",
            'Content-Type: text/html; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            '',
            chunk_split(base64_encode($htmlBody)),
            "--{$boundary}--",
        ];

        return implode("\r\n", $headers) . "\r\n\r\n" . implode("\r\n", $parts);
    }

    private function formatAddress(string $email, string $name): string
    {
        $cleanName = trim($name);
        if ($cleanName === '') {
            return "<{$email}>";
        }

        return $this->encodeHeader($cleanName) . " <{$email}>";
    }

    private function encodeHeader(string $value): string
    {
        if (preg_match('/[^\x20-\x7E]/', $value) === 1) {
            return '=?UTF-8?B?' . base64_encode($value) . '?=';
        }
        return str_replace(["\r", "\n"], '', $value);
    }

    private function sendCommand($socket, string $command, array $expectedCodes): string
    {
        $this->writeRaw($socket, $command . "\r\n");
        return $this->expectCode($socket, $expectedCodes);
    }

    private function writeRaw($socket, string $data): void
    {
        $written = @fwrite($socket, $data);
        if ($written === false) {
            throw new RuntimeException('Failed to write to SMTP socket.');
        }
    }

    private function expectCode($socket, array $expectedCodes): string
    {
        $response = '';
        while (($line = fgets($socket, 1024)) !== false) {
            $response .= $line;
            // Multi-line SMTP responses have '-' as the 4th char; final line has space
            if (strlen($line) < 4 || $line[3] === ' ') {
                break;
            }
        }

        $code = (int) substr($response, 0, 3);
        if (!in_array($code, $expectedCodes, true)) {
            throw new RuntimeException("Unexpected SMTP response ({$code}): " . trim($response));
        }

        return $response;
    }

    private function writeToLog(
        string $toEmail,
        string $toName,
        string $subject,
        string $textBody,
        string $htmlBody
    ): void {
        $logDir = defined('STORAGE_PATH') ? STORAGE_PATH . '/logs' : __DIR__ . '/../../../storage/logs';
        if (!is_dir($logDir)) {
            @mkdir($logDir, 0775, true);
        }

        $entry = sprintf(
            "[%s] TO: %s <%s>\nSUBJECT: %s\n--- TEXT ---\n%s\n--- HTML ---\n%s\n==================================================\n\n",
            date('Y-m-d H:i:s'),
            $toName,
            $toEmail,
            $subject,
            $textBody,
            $htmlBody
        );

        @file_put_contents($logDir . '/mail.log', $entry, FILE_APPEND | LOCK_EX);
    }
}
