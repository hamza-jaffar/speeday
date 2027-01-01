<?php

declare(strict_types=1);

namespace Validators;

use Core\Validator;
use DateTimeImmutable;
use Service\ApiKey\ApiKeyService;

class ApiKeyValidator extends Validator
{
    private array $customErrors = [];

    public function validateCreate(array $data): array
    {
        $this->customErrors = [];

        $name = isset($data['name']) ? trim((string) $data['name']) : '';
        if ($name === '') {
            $this->customErrors['name'][] = 'API key name is required.';
        } elseif (mb_strlen($name) < 2) {
            $this->customErrors['name'][] = 'API key name must be at least 2 characters.';
        } elseif (mb_strlen($name) > 120) {
            $this->customErrors['name'][] = 'API key name cannot exceed 120 characters.';
        }

        $scopes = $data['scopes'] ?? null;
        $validatedScopes = [];

        if (!is_array($scopes) || empty($scopes)) {
            $this->customErrors['scopes'][] = 'At least one permission scope must be selected.';
        } else {
            $allowed = array_keys(ApiKeyService::ALLOWED_SCOPES);
            $invalidScopes = [];

            foreach ($scopes as $scope) {
                if (!is_string($scope)) {
                    $invalidScopes[] = 'invalid';
                    continue;
                }

                $normalized = trim($scope);
                if (!in_array($normalized, $allowed, true)) {
                    $invalidScopes[] = $normalized;
                    continue;
                }

                if (!in_array($normalized, $validatedScopes, true)) {
                    $validatedScopes[] = $normalized;
                }
            }

            if (!empty($invalidScopes)) {
                $this->customErrors['scopes'][] =
                    'Unsupported scope(s) requested: ' . implode(', ', array_unique($invalidScopes)) . '.';
            } elseif (empty($validatedScopes)) {
                $this->customErrors['scopes'][] = 'At least one valid permission scope must be selected.';
            }
        }

        $expiresAt = null;
        if (array_key_exists('expires_at', $data) && $data['expires_at'] !== null && trim((string) $data['expires_at']) !== '') {
            $rawExpiry = trim((string) $data['expires_at']);
            $parsed = DateTimeImmutable::createFromFormat('Y-m-d\TH:i', $rawExpiry)
                ?: DateTimeImmutable::createFromFormat('Y-m-d\TH:i:s', $rawExpiry)
                ?: DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $rawExpiry)
                ?: DateTimeImmutable::createFromFormat('Y-m-d', $rawExpiry);

            if ($parsed === false) {
                $tryGeneric = strtotime($rawExpiry);
                if ($tryGeneric === false) {
                    $this->customErrors['expires_at'][] = 'Expiration date must be a valid date.';
                } else {
                    $parsed = (new DateTimeImmutable())->setTimestamp($tryGeneric);
                }
            }

            if ($parsed instanceof DateTimeImmutable) {
                // If date-only YYYY-MM-DD was provided, set end of day
                if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $rawExpiry)) {
                    $parsed = $parsed->setTime(23, 59, 59);
                }

                if ($parsed->getTimestamp() <= time()) {
                    $this->customErrors['expires_at'][] = 'Expiration date must be in the future.';
                } else {
                    $expiresAt = $parsed->format('Y-m-d H:i:s');
                }
            }
        }

        return [
            'name' => $name,
            'scopes' => $validatedScopes,
            'expires_at' => $expiresAt,
        ];
    }

    public function errors(): array
    {
        return array_merge(parent::errors(), $this->customErrors);
    }

    public function fails(): bool
    {
        return !empty($this->customErrors) || parent::fails();
    }
}
