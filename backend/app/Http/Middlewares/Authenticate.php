<?php

namespace Http\Middlewares;

use Core\Response;
class Authenticate
{
    public function handle(): void
    {
        if (
            empty($_SESSION['authenticated']) ||
            empty($_SESSION['user_id']) ||
            empty($_SESSION['merchant_id'])
        ) {
            Response::error(
                message: 'Unauthenticated. Please log in.',
                statusCode: 401
            );
        }
    }
}