<?php

require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

/**
 * Read Input
 */
$data = json_decode(file_get_contents("php://input"), true);

if (
    empty($data['email']) ||
    empty($data['password'])
) {
    jsonResponse(["error" => "Email and password are required"], 400);
}

$db = Database::connect();

/**
 * Fetch User With Role
 */
$stmt = $db->prepare("
    SELECT 
        u.user_id,
        u.full_name,
        u.email,
        u.password_hash,
        u.is_active,
        u.student_tool_access,
        u.created_at,
        r.role_name
    FROM users u
    INNER JOIN roles r ON r.role_id = u.role_id
    WHERE u.email = ?
    LIMIT 1
");

$stmt->execute([$data['email']]);
$user = $stmt->fetch(PDO::FETCH_ASSOC);

/**
 * Validate User
 */
if (!$user) {
    jsonResponse(["error" => "Invalid email or password"], 401);
}

if ((int)$user['is_active'] !== 1) {
    jsonResponse(["error" => "User account is inactive"], 403);
}

/**
 * Verify Password
 */
if (!password_verify($data['password'], $user['password_hash'])) {
    jsonResponse(["error" => "Invalid email or password"], 401);
}

/**
 * Successful Login Response
 */
jsonResponse([
    "message" => "Login successful",
    "user" => [
        "user_id"    => $user['user_id'],
        "full_name" => $user['full_name'],
        "email"     => $user['email'],
        "role"      => $user['role_name'],
        "student_tool_access" => (int)$user['student_tool_access'],
        "is_active" => $user['is_active'],
        "created_at" => $user['created_at']
    ]
], 200);

?>
