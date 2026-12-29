<?php

declare(strict_types=1);

namespace Core;

class Validator
{
    private array $errors = [];

    public function required(array $data, string $field): self
    {
        if(!isset($data[$field]) || trim((string)$data[$field]) === '' )
        {
            $this->errors[$field][] = $this->formatFieldName($field) . ' is required.';
        }

        return $this;
    }

    public function email(array $data, string $field): self
    {
        if (
            isset($data[$field]) &&
            !filter_var($data[$field], FILTER_VALIDATE_EMAIL)
        ) {
            $this->errors[$field][] = 'Please enter a valid email.';
        }

        return $this;
    }

    public function min(array $data, string $field, int $length): self
    {
        if (
            isset($data[$field]) &&
            strlen((string) $data[$field]) < $length
        ) {
            $this->errors[$field][] =
                $this->formatFieldName($field) . " must be at least {$length} characters.";
        }

        return $this;
    }

    public function max(array $data, string $field, int $length): self
    {
        if (
            isset($data[$field]) &&
            strlen((string) $data[$field]) > $length
        ) {
            $this->errors[$field][] =
                $this->formatFieldName($field) . " cannot exceed {$length} characters.";
        }

        return $this;
    }

    public function confirmed(array $data, string $field): self
    {
        if (
            ($data[$field] ?? null) !==
            ($data[$field . '_confirmation'] ?? null)
        ) {
            $this->errors[$field][] = $this->formatFieldName($field) . ' confirmation does not match.';
        }

        return $this;
    }


    public function errors(): array
    {
        return $this->errors;
    }

    public function fails(): bool
    {
        return !empty($this->errors);
    }

    private function formatFieldName(string $field): string
    {
        return ucfirst(str_replace('_', ' ', $field));
    }
}