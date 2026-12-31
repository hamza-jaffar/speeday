<?php

declare(strict_types=1);

namespace Validators\Shipment;

use Core\Validator;

class ShipmentValidator
{
    public static function validateCreate(array $data): ?array
    {
        $validator = new Validator();

        $validator
            ->max($data, 'order_reference', 100)
            ->required($data, 'sender_name')
            ->max($data, 'sender_name', 150)
            ->required($data, 'sender_phone')
            ->max($data, 'sender_phone', 30)
            ->required($data, 'pickup_address')
            ->max($data, 'pickup_address', 1000)
            ->required($data, 'pickup_city')
            ->max($data, 'pickup_city', 100)
            ->required($data, 'receiver_name')
            ->max($data, 'receiver_name', 150)
            ->required($data, 'receiver_phone')
            ->max($data, 'receiver_phone', 30)
            ->max($data, 'receiver_alternate_phone', 30)
            ->required($data, 'delivery_address')
            ->max($data, 'delivery_address', 1000)
            ->required($data, 'delivery_city')
            ->max($data, 'delivery_city', 100)
            ->max($data, 'delivery_instructions', 500)
            ->max($data, 'parcel_description', 255);

        $errors = $validator->errors();

        $quantity = $data['quantity'] ?? 1;
        if (!is_numeric($quantity) || (int) $quantity < 1 || (int) $quantity > 1000) {
            $errors['quantity'][] = 'Quantity must be between 1 and 1000.';
        }

        if (!isset($data['weight']) || $data['weight'] === '' || !is_numeric($data['weight']) || (float) $data['weight'] <= 0 || (float) $data['weight'] > 5000) {
            $errors['weight'][] = 'Weight must be greater than 0 and up to 5000 kg.';
        }

        foreach (['length', 'width', 'height', 'declared_value'] as $numericField) {
            if (isset($data[$numericField]) && $data[$numericField] !== '' && $data[$numericField] !== null) {
                if (!is_numeric($data[$numericField]) || (float) $data[$numericField] < 0) {
                    $errors[$numericField][] = ucfirst(str_replace('_', ' ', $numericField)) . ' must be a non-negative number.';
                }
            }
        }

        $paymentType = strtolower(trim((string) ($data['payment_type'] ?? 'cod')));
        if (!in_array($paymentType, ['cod', 'prepaid'], true)) {
            $errors['payment_type'][] = 'Payment type must be cod or prepaid.';
        }

        $codAmount = $data['cod_amount'] ?? 0;
        if (!is_numeric($codAmount) || (float) $codAmount < 0) {
            $errors['cod_amount'][] = 'COD amount must be a non-negative number.';
        } elseif ($paymentType === 'cod' && (float) $codAmount <= 0) {
            $errors['cod_amount'][] = 'COD amount must be greater than 0 for COD shipments.';
        }

        if (isset($data['status']) && $data['status'] !== '' && !in_array($data['status'], ['pending', 'booked'], true)) {
            $errors['status'][] = 'Initial status must be pending or booked.';
        }

        return empty($errors) ? null : $errors;
    }

    public static function validateUpdate(array $data): ?array
    {
        return self::validateCreate($data);
    }

    public static function validatePickupRequest(array $data): ?array
    {
        $validator = new Validator();

        $validator
            ->required($data, 'pickup_contact_name')
            ->max($data, 'pickup_contact_name', 150)
            ->required($data, 'pickup_phone')
            ->max($data, 'pickup_phone', 30)
            ->required($data, 'pickup_address')
            ->max($data, 'pickup_address', 1000)
            ->required($data, 'pickup_city')
            ->max($data, 'pickup_city', 100)
            ->required($data, 'requested_date')
            ->max($data, 'preferred_time', 50)
            ->max($data, 'instructions', 500);

        $errors = $validator->errors();

        if (!empty($data['requested_date'])) {
            $date = \DateTimeImmutable::createFromFormat('Y-m-d', (string) $data['requested_date']);
            if (!$date || $date->format('Y-m-d') !== (string) $data['requested_date']) {
                $errors['requested_date'][] = 'Requested date must be in YYYY-MM-DD format.';
            }
        }

        $shipmentIds = $data['shipment_ids'] ?? null;
        if (!is_array($shipmentIds) || count($shipmentIds) === 0) {
            $errors['shipment_ids'][] = 'Select at least one shipment for pickup.';
        } else {
            foreach ($shipmentIds as $id) {
                if (!is_numeric($id) || (int) $id <= 0) {
                    $errors['shipment_ids'][] = 'Invalid shipment ID in selection.';
                    break;
                }
            }
        }

        return empty($errors) ? null : $errors;
    }

    public static function validateReturnRequest(array $data): ?array
    {
        $validator = new Validator();

        $validator
            ->required($data, 'reason')
            ->max($data, 'reason', 500);

        $errors = $validator->errors();

        if (empty($data['shipment_id']) || !is_numeric($data['shipment_id']) || (int) $data['shipment_id'] <= 0) {
            $errors['shipment_id'][] = 'Valid shipment ID is required.';
        }

        $returnType = $data['return_type'] ?? 'merchant_requested';
        if (!in_array($returnType, ['rto', 'merchant_requested'], true)) {
            $errors['return_type'][] = 'Return type must be rto or merchant_requested.';
        }

        return empty($errors) ? null : $errors;
    }
}
