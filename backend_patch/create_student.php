<?php
require_once API_ROOT . '/config/auth.php';
require_once API_ROOT . '/middlewares/RoleMiddleware.php';
require_once API_ROOT . '/utils/Response.php';
require_once API_ROOT . '/config/database.php';

allowRole(authenticate(), ['ADMIN']);
$data = json_decode(file_get_contents('php://input'), true) ?: [];
$name = trim((string)($data['full_name'] ?? ''));
$email = strtolower(trim((string)($data['email'] ?? '')));
$password = $data['password'] ?? '';
$tools = filter_var($data['student_tool_access'] ?? null, FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1, 'max_range' => 3]]);
if ($name === '' || mb_strlen($name) > 100 || strlen($email) > 150 || !filter_var($email, FILTER_VALIDATE_EMAIL) || $tools === false) {
    jsonResponse(['error' => 'Enter a name, valid email, and select at least one tool.'], 422);
}
if (!is_string($password) || strlen($password) < 12 || strlen($password) > 72 || strpos($password, "\0") !== false) {
    jsonResponse(['error' => 'Enter a password between 12 and 72 bytes.'], 422);
}

$db = Database::connect();
$duplicate = $db->prepare('SELECT 1 FROM users WHERE LOWER(TRIM(email)) = ? LIMIT 1');
$duplicate->execute([$email]);
if ($duplicate->fetchColumn()) jsonResponse(['error' => 'An account already uses this email address.'], 409);
try {
    $statement = $db->prepare("INSERT INTO users (role_id, full_name, email, password_hash, is_active, student_tool_access, RegID)
        SELECT role_id, ?, ?, ?, 1, ?, 0 FROM roles WHERE role_name = 'STUDENT' LIMIT 1");
    $statement->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT), $tools]);
    if ($statement->rowCount() !== 1) jsonResponse(['error' => 'Student role is unavailable.'], 500);
    jsonResponse(['user_id' => (int)$db->lastInsertId()], 201);
} catch (PDOException $error) {
    if ((int)($error->errorInfo[1] ?? 0) === 1062) {
        jsonResponse(['error' => 'An account already uses this email address.'], 409);
    }
    error_log('Create student failed: ' . $error->getCode());
    jsonResponse(['error' => 'Unable to create student.'], 500);
}
