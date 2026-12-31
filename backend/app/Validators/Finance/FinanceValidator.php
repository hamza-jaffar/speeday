<?php

declare(strict_types=1);

namespace Validators\Finance;

use Core\Validator;
use DateTimeImmutable;

class FinanceValidator
{
    public static function validateBankAccount(array $data): ?array
    {
        $validator = new Validator();

        $validator
            ->required($data, 'bank_name')
            ->min($data, 'bank_name', 2)
            ->max($data, 'bank_name', 150)

            ->required($data, 'account_title')
            ->min($data, 'account_title', 2)
            ->max($data, 'account_title', 150)

            ->required($data, 'account_number')
            ->min($data, 'account_number', 5)
            ->max($data, 'account_number', 100)

            ->max($data, 'iban', 34)
            ->max($data, 'branch_name', 150)
            ->max($data, 'branch_code', 30);

        $errors = $validator->errors();

        if (!empty($data['iban'])) {
            $iban = strtoupper(preg_replace('/\s+/', '', (string) $data['iban']) ?? '');
            if (strlen($iban) < 10 || strlen($iban) > 34 || !preg_match('/^[A-Z0-9]+$/', $iban)) {
                $errors['iban'][] = 'IBAN must be 10–34 alphanumeric characters.';
            }
        }

        return empty($errors) ? null : $errors;
    }

    public static function validateSettlementRequest(array $data): ?array
    {
        $validator = new Validator();

        $validator
            ->required($data, 'bank_account_id')
            ->max($data, 'period_start', 10)
            ->max($data, 'period_end', 10);

        $errors = $validator->errors();

        if (isset($data['bank_account_id']) && trim((string) $data['bank_account_id']) !== '') {
            if (!is_numeric($data['bank_account_id']) || (int) $data['bank_account_id'] <= 0) {
                $errors['bank_account_id'][] = 'Please select a valid bank account for payout.';
            }
        }

        $parsedDates = [];
        foreach (['period_start' => 'Start date', 'period_end' => 'End date'] as $field => $label) {
            if (isset($data[$field]) && $data[$field] !== '' && $data[$field] !== null) {
                $date = DateTimeImmutable::createFromFormat('Y-m-d', (string) $data[$field]);
                if (!$date || $date->format('Y-m-d') !== (string) $data[$field]) {
                    $errors[$field][] = "{$label} must be in YYYY-MM-DD format.";
                } else {
                    $parsedDates[$field] = $date;
                }
            }
        }

        if (
            isset($parsedDates['period_start'], $parsedDates['period_end']) &&
            $parsedDates['period_start'] > $parsedDates['period_end']
        ) {
            $errors['period_end'][] = 'End date must be on or after the start date.';
        }

        if (isset($data['transaction_ids']) && $data['transaction_ids'] !== null) {
            if (!is_array($data['transaction_ids'])) {
                $errors['transaction_ids'][] = 'Transaction IDs must be an array.';
            } elseif (count($data['transaction_ids']) === 0) {
                $errors['transaction_ids'][] = 'Select at least one transaction or omit transaction_ids to include all available.';
            } else {
                foreach ($data['transaction_ids'] as $tid) {
                    if (!is_numeric($tid) || (int) $tid <= 0) {
                        $errors['transaction_ids'][] = 'All transaction IDs must be valid positive integers.';
                        break;
                    }
                }
            }
        }

        return empty($errors) ? null : $errors;
    }

    public static function validateSettlementCancel(array $data): ?array
    {
        $validator = new Validator();

        $validator
            ->required($data, 'id')
            ->max($data, 'reason', 500);

        $errors = $validator->errors();

        if (isset($data['id']) && trim((string) $data['id']) !== '') {
            if (!is_numeric($data['id']) || (int) $data['id'] <= 0) {
                $errors['id'][] = 'Valid settlement ID is required.';
            }
        }

        return empty($errors) ? null : $errors;
    }
}
