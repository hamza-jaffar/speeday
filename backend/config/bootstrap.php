<?php

declare(strict_types=1);

use Dotenv\Dotenv;

/*
 * Define Application Paths
 */
define('BASE_PATH', dirname(__DIR__));
const CONFIG_PATH = BASE_PATH . '/config';
const STORAGE_PATH = BASE_PATH . '/storage';

/*
 * Load Composer Autoloader
 */
require_once BASE_PATH . '/vendor/autoload.php';

/*
 * Load Core Functions
 */
require_once BASE_PATH . '/core/Response.php';
require_once BASE_PATH . '/core/Request.php';

/*
 * Load Helpers
 */
require_once __DIR__ . '/../helpers/config.php';

/*
 * Load Environment Variables
 */
$dotenv = Dotenv::createImmutable(BASE_PATH);

$dotenv->safeLoad();

/*
 * Load Application Configuration
 */
$app = require CONFIG_PATH . '/app.php';

/*
 * Configure TimeZone
 */
date_default_timezone_set($app['timezone']);

/*
 * Configure Error Reporting
 */
if ($app['debug']) {
    error_reporting(E_ALL);
    ini_set('display_errors', true);
} else {
    error_reporting(0);
    ini_set('display_errors', false);
}

ini_set('log_errors', true);
ini_set('log_errors', STORAGE_PATH . '/logs/php-errors.log');

/*
 * Configure CORS for Frontend Requests
 */
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigin = rtrim((string) ($app['frontend_url'] ?? ''), '/');

if ($origin !== '' && $allowedOrigin !== '' && strcasecmp($origin, $allowedOrigin) === 0) {
    header("Access-Control-Allow-Origin: {$origin}");
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Accept, Authorization, X-Requested-With');
    header('Vary: Origin');

    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

/*
 * Configure Session
 */
if (session_status() !== PHP_SESSION_ACTIVE) {
    $session = $app['session'];

    session_name($session['name']);

    session_set_cookie_params([
        'lifetime' => $session['lifetime'],
        'path' => '/',
        'domain' => '',
        'secure' => $session['secure'],
        'httponly' => $session['httponly'],
        'samesite' => $session['samesite'],
    ]);

    session_start();
}

/*
 * Initialize Database
*/
$db = require CONFIG_PATH . '/database.php';

/*
 * Return Application Dependencies
*/
return [
    'app' => $app,
    'db' => $db,
];