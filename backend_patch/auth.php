<?php

require_once __DIR__ . "/database.php";

function authenticate() {

    if (
        !isset($_SERVER['PHP_AUTH_USER']) ||
        !isset($_SERVER['PHP_AUTH_PW'])
    ) {
        http_response_code(401);
        echo json_encode(["error" => "Authorization required"]);
        exit;
    }

    $email = $_SERVER['PHP_AUTH_USER'];
    $password = $_SERVER['PHP_AUTH_PW'];

    $db = Database::connect();

    $stmt = $db->prepare("
        SELECT 
            u.user_id,
            u.full_name,
            u.email,
            u.password_hash,
            u.is_active,
            u.student_tool_access,
            r.role_name
        FROM users u
        JOIN roles r ON u.role_id = r.role_id
        WHERE u.email = ?
        LIMIT 1
    ");

    $stmt->execute([$email]);
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

    /**
     * User not found
     */
    if (!$user) {
        http_response_code(401);
        echo json_encode(["error" => "Invalid credentials"]);
        exit;
    }

    if ((int)$user['is_active'] !== 1) {
        http_response_code(403);
        echo json_encode(["error" => "Your account is blocked. Please contact the administrator."]);
        exit;
    }

    /**
     * Password verification (CRITICAL)
     */
    if (!password_verify($password, $user['password_hash'])) {
        http_response_code(401);
        echo json_encode(["error" => "Invalid credentials"]);
        exit;
    }

    /**
     * OPTIONAL: remove password before returning
     */
    unset($user['password']);

    return $user;
}
