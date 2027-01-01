<?php

declare(strict_types=1);

namespace Service\Auth;

use Database;
use DomainException;
use RuntimeException;
use Service\Mail\SmtpMailer;
use Throwable;

class PasswordResetService
{
    private const TOKEN_EXPIRY_MINUTES = 60;

    private SmtpMailer $mailer;

    public function __construct(
        private Database $db,
        ?SmtpMailer $mailer = null
    ) {
        $this->mailer = $mailer ?? new SmtpMailer();
    }

    /**
     * Generates a single-use password reset token, stores its SHA-256 hash,
     * and sends a reset link email to the user.
     * Always completes silently for unknown/inactive emails to prevent user enumeration.
     *
     * @return array{sent: bool, user_id: ?int, merchant_id: ?int, mail_error: ?string}
     * @throws Throwable
     */
    public function sendResetLink(string $email): array
    {
        $normalizedEmail = strtolower(trim($email));

        $user = $this->db->fetchOne(
            "SELECT id, merchant_id, name, email, status
             FROM users
             WHERE LOWER(email) = :email
             LIMIT 1",
            ['email' => $normalizedEmail]
        );

        if ($user === null || in_array((string) $user['status'], ['suspended', 'deactivated'], true)) {
            return [
                'sent' => false,
                'user_id' => null,
                'merchant_id' => null,
                'mail_error' => null,
            ];
        }

        $userId = (int) $user['id'];
        $merchantId = (int) $user['merchant_id'];
        $userName = (string) $user['name'];
        $userEmail = (string) $user['email'];

        $rawToken = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $rawToken);
        $expiresAt = date('Y-m-d H:i:s', time() + (self::TOKEN_EXPIRY_MINUTES * 60));

        $this->db->transaction(static function (Database $db) use ($userId, $tokenHash, $expiresAt): void {
            // Invalidate any previous unused reset tokens for this user
            $db->execute(
                'UPDATE password_reset_tokens
                 SET used_at = NOW()
                 WHERE user_id = :user_id AND used_at IS NULL',
                ['user_id' => $userId]
            );

            // Note: column is named `token_has` in migration 003_create_password_reset_tokens_table.sql
            $db->execute(
                'INSERT INTO password_reset_tokens (user_id, token_has, expires_at)
                 VALUES (:user_id, :token_hash, :expires_at)',
                [
                    'user_id' => $userId,
                    'token_hash' => $tokenHash,
                    'expires_at' => $expiresAt,
                ]
            );
        });

        $frontendUrl = rtrim((string) config('app.frontend_url', 'http://localhost:5173'), '/');
        $resetLink = $frontendUrl . '/reset-password?token=' . urlencode($rawToken) . '&email=' . urlencode($userEmail);

        $subject = 'Reset Your Speeday Merchant Portal Password';
        $htmlBody = $this->buildResetEmailHtml($userName, $resetLink);
        $textBody = $this->buildResetEmailText($userName, $resetLink);

        $mailError = null;
        $sent = false;
        try {
            $sent = $this->mailer->send($userEmail, $subject, $htmlBody, $textBody, $userName);
        } catch (RuntimeException $e) {
            $mailError = $e->getMessage();
            error_log('[PasswordResetService] Mail send failed: ' . $mailError);
        }

        return [
            'sent' => $sent,
            'user_id' => $userId,
            'merchant_id' => $merchantId,
            'mail_error' => $mailError,
        ];
    }

    /**
     * Checks whether a given email + token pair corresponds to a valid, unused, unexpired reset record.
     */
    public function verifyToken(string $email, string $rawToken): bool
    {
        return $this->findValidTokenRecord($email, $rawToken) !== null;
    }

    /**
     * Resets the user's password inside a database transaction if the token is valid.
     *
     * @return array{user_id: int, merchant_id: int, email: string}
     * @throws Throwable
     */
    public function resetPassword(string $email, string $rawToken, string $newPassword): array
    {
        $record = $this->findValidTokenRecord($email, $rawToken);
        if ($record === null) {
            throw new DomainException('This password reset link is invalid or has expired.', 422);
        }

        $userId = (int) $record['user_id'];
        $merchantId = (int) $record['merchant_id'];
        $userEmail = (string) $record['email'];
        $passwordHash = password_hash($newPassword, PASSWORD_DEFAULT);

        $this->db->transaction(static function (Database $db) use ($passwordHash, $userId): void {
            $db->execute(
                'UPDATE users
                 SET password = :password,
                     password_changed_at = NOW(),
                     remember_token = NULL,
                     failed_login_attempts = 0,
                     locked_until = NULL
                 WHERE id = :user_id',
                [
                    'password' => $passwordHash,
                    'user_id' => $userId,
                ]
            );

            // Mark all unused tokens for this user as used
            $db->execute(
                'UPDATE password_reset_tokens
                 SET used_at = NOW()
                 WHERE user_id = :user_id AND used_at IS NULL',
                ['user_id' => $userId]
            );
        });

        return [
            'user_id' => $userId,
            'merchant_id' => $merchantId,
            'email' => $userEmail,
        ];
    }

    private function findValidTokenRecord(string $email, string $rawToken): ?array
    {
        $normalizedEmail = strtolower(trim($email));
        $trimmedToken = trim($rawToken);

        if ($normalizedEmail === '' || $trimmedToken === '' || strlen($trimmedToken) !== 64) {
            return null;
        }

        $tokenHash = hash('sha256', $trimmedToken);

        $record = $this->db->fetchOne(
            "SELECT
                prt.id,
                prt.user_id,
                prt.token_has,
                prt.expires_at,
                prt.used_at,
                u.merchant_id,
                u.email,
                u.status AS user_status
             FROM password_reset_tokens prt
             INNER JOIN users u ON u.id = prt.user_id
             WHERE LOWER(u.email) = :email
               AND prt.token_has = :token_hash
               AND prt.used_at IS NULL
               AND prt.expires_at > NOW()
             ORDER BY prt.id DESC
             LIMIT 1",
            [
                'email' => $normalizedEmail,
                'token_hash' => $tokenHash,
            ]
        );

        if ($record === null) {
            return null;
        }

        if (!hash_equals((string) $record['token_has'], $tokenHash)) {
            return null;
        }

        if (in_array((string) $record['user_status'], ['suspended', 'deactivated'], true)) {
            return null;
        }

        return $record;
    }

    private function buildResetEmailHtml(string $name, string $resetLink): string
    {
        $safeName = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
        $safeLink = htmlspecialchars($resetLink, ENT_QUOTES, 'UTF-8');
        $minutes = self::TOKEN_EXPIRY_MINUTES;
        $year = date('Y');

        return <<<HTML
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset Your Password</title>
</head>
<body style="margin:0;padding:0;background-color:#f6f3ee;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#171717;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background:#ffffff;border-radius:14px;border:1px solid #e8e2da;overflow:hidden;">
          <tr>
            <td style="padding:22px 28px;border-bottom:2px solid #eb6119;">
              <span style="display:inline-block;width:30px;height:30px;line-height:30px;text-align:center;border-radius:7px;background:#eb6119;color:#ffffff;font-weight:800;font-size:16px;vertical-align:middle;margin-right:8px;">S</span>
              <span style="font-size:16px;font-weight:800;letter-spacing:0.04em;color:#111827;vertical-align:middle;">SPEEDAY</span>
              <span style="font-size:11px;color:#6b7280;margin-left:6px;vertical-align:middle;">Merchant Portal</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#111827;">Reset your password</h1>
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#4b5563;">
                Hi {$safeName},
              </p>
              <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#4b5563;">
                We received a request to reset the password for your Speeday Merchant Portal account. Click the button below to choose a new password. This link will expire in <strong>{$minutes} minutes</strong>.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 22px;">
                <tr>
                  <td align="center" style="border-radius:8px;background:#eb6119;">
                    <a href="{$safeLink}" target="_blank" rel="noopener" style="display:inline-block;padding:12px 26px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                      Reset Password
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#6b7280;">
                If the button doesn't work, copy and paste this link into your browser:
              </p>
              <p style="margin:0 0 18px;font-size:12px;line-height:1.5;word-break:break-all;color:#eb6119;">
                <a href="{$safeLink}" style="color:#eb6119;text-decoration:underline;">{$safeLink}</a>
              </p>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;">
                If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 28px;background:#faf8f5;border-top:1px solid #efece7;font-size:11px;color:#858078;text-align:center;">
              &copy; {$year} Speeday Courier Management System. All rights reserved.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
HTML;
    }

    private function buildResetEmailText(string $name, string $resetLink): string
    {
        $minutes = self::TOKEN_EXPIRY_MINUTES;

        return "Hi {$name},\n\n"
            . "We received a request to reset the password for your Speeday Merchant Portal account.\n"
            . "Open the link below to set a new password (expires in {$minutes} minutes):\n\n"
            . "{$resetLink}\n\n"
            . "If you did not request a password reset, you can safely ignore this email.\n\n"
            . "— Speeday Merchant Portal";
    }
}
