<?php

$allowedOrigins = [
    'http://localhost:3000',
    'http://localhost:4173',
    'http://localhost:5173',
    'https://lms.thakurcapital.com',
    'https://thakurcapital.com',
    'https://www.thakurcapital.com'
    ,'https://localhost'
    ,'capacitor://localhost'
];

if (
    isset($_SERVER['HTTP_ORIGIN']) &&
    in_array($_SERVER['HTTP_ORIGIN'], $allowedOrigins)
) {
    header('Access-Control-Allow-Origin: ' . $_SERVER['HTTP_ORIGIN']);
}


//header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Credentials: true");


// Allow methods
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");


// Allow headers
header("Access-Control-Allow-Headers: Content-Type, Authorization");


// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
http_response_code(200);
exit();
}

define('API_ROOT', __DIR__);
define('PROJECT_ROOT', dirname(__DIR__, 2));


header("Content-Type: application/json");

$uri = trim(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH), '/');

/*
Example:
edu/api/users/create
→ users/CreateUser.php
*/

$base = 'edu/api/';
if (strpos($uri, $base) === 0) {
    $uri = substr($uri, strlen($base));
}

$parts = explode('/', $uri);

// $module = ucfirst($parts[0] ?? '');
// $action = ucfirst($parts[1] ?? '');

$module = $parts[0] ?? '';
$action = $parts[1] ?? '';
 
// echo $action;

if (!$module || !$action) {
    http_response_code(404);
    echo json_encode(["error" => "Invalid API"]);
    exit;
}

$file = __DIR__ . "/$parts[0]/$action.php";


if (!file_exists($file)) {
    http_response_code(404);
    echo json_encode(["error" => "API file not found"]);
    exit;
}

require $file;
