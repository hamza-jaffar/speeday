<?php

namespace Http\Controllers;

use Database;
use Core\Response;

class AuthController
{
    public function __construct(Database $db)
    {
        //
    }

    public function login()
    {
        Response::success(
            message: 'You are logged in'
        );
    }
}