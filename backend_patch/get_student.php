<?php

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

/**
 * Authenticate User
 */
$authUser = authenticate();

/**
 * Allow ADMIN & MONITOR only
 */
allowRole($authUser, ["ADMIN", "MONITOR"]);

/**
 * Validate user_id
 */
$userId = $_GET['user_id'] ?? null;

if (empty($userId)) {
    jsonResponse(["error" => "user_id is required"], 400);
}

$db = Database::connect();

/**
 * If MONITOR → check enrollment relation
 */
if ($authUser['role_name'] === 'MONITOR') {

    $check = $db->prepare("
        SELECT 1
        FROM enrollments
        WHERE student_id = ?
          AND monitor_id = ?
        LIMIT 1
    ");
    $check->execute([
        $userId,
        $authUser['user_id']
    ]);

    if (!$check->fetch()) {
        jsonResponse([
            "error" => "Access denied. Student is not assigned to this monitor."
        ], 403);
    }
}

/**
 * Fetch User Info
 */
$stmt = $db->prepare("
    SELECT
        user_id,
        role_id,
        full_name,
        email,
        is_active,
        student_tool_access,
        created_at
    FROM users
    WHERE user_id = ?
");
$stmt->execute([$userId]);

$userData = $stmt->fetch();

if (!$userData) {
    jsonResponse(["error" => "User not found"], 404);
}

jsonResponse([
    "data" => $userData
], 200);

?>
