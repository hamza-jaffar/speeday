<?php

declare(strict_types=1);

namespace Http\Controllers\Auth;

use Core\Request;
use Core\Response;
use Database;
use DomainException;
use JsonException;
use Service\Audit\AuditLogService;
use Service\Auth\PasswordResetService;
use Throwable;
use Validators\AuthValidator;

class PasswordResetController
{
    private PasswordResetService $passwordResetService;
    private AuditLogService $auditService;

    public function __construct(Database $db)
    {
        $this->passwordResetService = new PasswordResetService($db);
        $this->auditService = new AuditLogService($db);
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function forgotPassword(): never
    {
        $data = Request::json();
        $errors = AuthValidator::validateForgotPassword($data);

        if ($errors !== null) {
            Response::validation($errors, 'Please enter a valid email address.');
        }

        $email = (string) $data['email'];
        $result = $this->passwordResetService->sendResetLink($email);

        if ($result['user_id'] !== null && $result['merchant_id'] !== null) {
            $this->auditService->log(
                action: 'password_reset_requested',
                module: 'auth',
                description: $result['sent']
                    ? 'Password reset link emailed to user.'
                    : 'Password reset requested (email delivery failed — check SMTP configuration).',
                entityType: 'user',
                entityId: $result['user_id'],
                merchantId: $result['merchant_id'],
                userId: $result['user_id']
            );
        }

        if ($result['mail_error'] !== null && (bool) config('app.debug', false)) {
            Response::error(
                'Unable to send reset email. Check SMTP settings in .env: ' . $result['mail_error'],
                500
            );
        }

        // Always return the same generic success message to prevent email enumeration.
        Response::success(
            message: 'If an account exists for that email address, a password reset link has been sent.'
        );
    }

    /**
     * @throws JsonException
     */
    public function verifyToken(): never
    {
        $data = Request::json();
        $email = trim((string) ($data['email'] ?? ''));
        $token = trim((string) ($data['token'] ?? ''));

        $valid = $this->passwordResetService->verifyToken($email, $token);

        if (!$valid) {
            Response::error('This password reset link is invalid or has expired.', 422);
        }

        Response::success(
            data: ['valid' => true],
            message: 'Reset token is valid.'
        );
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function resetPassword(): never
    {
        $data = Request::json();
        $errors = AuthValidator::validateResetPassword($data);

        if ($errors !== null) {
            Response::validation($errors, 'Please check your password reset details.');
        }

        try {
            $result = $this->passwordResetService->resetPassword(
                (string) $data['email'],
                (string) $data['token'],
                (string) $data['password']
            );

            $this->auditService->log(
                action: 'password_reset_completed',
                module: 'auth',
                description: 'User reset their password using an email reset link.',
                entityType: 'user',
                entityId: $result['user_id'],
                merchantId: $result['merchant_id'],
                userId: $result['user_id']
            );

            Response::success(
                message: 'Your password has been reset successfully. You can now sign in with your new password.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }
}
