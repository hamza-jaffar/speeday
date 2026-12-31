<?php

declare(strict_types=1);

namespace Service\Auth;

use Database;
use PDO;
use PDOException;
use DomainException;
use Random\RandomException;
use Throwable;

class RegistrationService
{
    public function __construct(private Database $db)
    {
    }

    /**
     * @throws Throwable
     * @throws RandomException
     */
    public function register(array $data): array
    {
        $pdo = $this->db->pdo();
        $status = config('app.set_pending_status', true) ? 'pending' : 'active';

        // Check if business or owner already exists
        $statement = $pdo->prepare(
            'SELECT id FROM merchants WHERE business_email = :business_email
                    UNION 
                    SELECT id FROM users WHERE email = :owner_email'
        );

        $statement->execute([
            'business_email' => $data['business_email'],
            'owner_email' => $data['email'],
        ]);

        if ($statement->fetch()) {
            throw new DomainException('The business email or owner email already exists.');
        }

        try {
            $pdo->beginTransaction();

            $merchantCode = 'SPEEDAY-' . strtoupper(bin2hex(random_bytes(4)));

            // Create insert merchant statement
            $statement = $pdo->prepare(
                'INSERT INTO merchants (
                            merchant_code,
                            business_email,
                            business_name,
                            business_phone,
                            business_address,
                            city,
                            status
                        ) VALUES (
                            :merchant_code,
                            :business_email,
                            :business_name,
                            :business_phone,
                            :business_address,
                            :city,
                            :status
                        )'
            );

            // Execute insert merchant statement
            $statement->execute([
                'merchant_code' => $merchantCode,
                'business_email' => trim($data['business_email']),
                'business_name' => trim($data['business_name']),
                'business_phone' => trim($data['business_phone']),
                'business_address' => trim($data['business_address']),
                'city' => !empty($data['city'])
                    ? trim($data['city'])
                    : null,
                'status' => $status
            ]);

            $merchantId = (int) $pdo->lastInsertId();

            // Create insert user statement
            $statement = $pdo->prepare(
                'INSERT INTO users (
                        merchant_id,
                        name,
                        email,
                        password,
                        status
                    ) VALUES (
                        :merchant_id,
                        :name,
                        :email,
                        :password,
                        :status
                )'
            );

            // Execute insert user statement
            $statement->execute([
                'merchant_id' => $merchantId,
                'name' => trim($data['name']),
                'email' => trim($data['email']),
                'password' => password_hash($data['password'], PASSWORD_DEFAULT),
                'status' => $status
            ]);

            $userId = (int) $pdo->lastInsertId();

            $pdo->commit();

            session_regenerate_id(true);

            $_SESSION['user_id'] = $userId;
            $_SESSION['merchant_id'] = $merchantId;
            $_SESSION['authenticated'] = true;

            return [
                'merchantId' => $merchantId,
                'merchant_code' => $merchantCode,
                'userId' => $userId,
                'business_email' => $data['email'],
                'business_name' => $data['name'],
                'owner_email' => $data['email'],
                'owner_name' => $data['name'],
                'status' => 'pending',
            ];

        } catch (PDOException $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            if ($exception->getCode() === 23000) {
                throw new DomainException('The business email or owner email is already registered.');
            }

            throw $exception;
        } catch (Throwable $exception) {

            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }

            throw $exception;
        }
    }
}