<?php
require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
$db = Database::connect();
$method = $_SERVER['REQUEST_METHOD'];
$payload = json_decode(file_get_contents('php://input'), true) ?: [];

$db->exec("CREATE TABLE IF NOT EXISTS app_dropdown_options (
    option_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    option_group VARCHAR(80) NOT NULL,
    option_value VARCHAR(150) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_dropdown_group_value (option_group, option_value),
    KEY idx_dropdown_group_active (option_group, is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

$defaults = [
    'trading_feeling' => ['Excellent', 'Good', 'Neutral', 'Low energy', 'Tired', 'Stressed', 'Unwell'],
    'trading_emotion' => ['Calm', 'Confident', 'Focused', 'Excited', 'Fearful', 'Greedy', 'Anxious', 'Frustrated', 'Revenge trading', 'Overconfident', 'Confused', 'Patient'],
    'lecture_platform' => ['YouTube', 'Zoom', 'Google Meet', 'Microsoft Teams', 'Vimeo']
];
foreach ($defaults as $group => $values) {
    $count = $db->prepare('SELECT COUNT(*) FROM app_dropdown_options WHERE option_group=?');
    $count->execute([$group]);
    if ((int)$count->fetchColumn() === 0) {
        $insert = $db->prepare('INSERT INTO app_dropdown_options(option_group,option_value,sort_order) VALUES(?,?,?)');
        foreach ($values as $index => $value) $insert->execute([$group, $value, $index + 1]);
    }
}

if ($method === 'GET') {
    $group = trim($_GET['group'] ?? '');
    $params = [];
    $sql = 'SELECT option_id,option_group,option_value,sort_order FROM app_dropdown_options WHERE is_active=1';
    if ($group !== '') { $sql .= ' AND option_group=?'; $params[] = $group; }
    $sql .= ' ORDER BY option_group,sort_order,option_value';
    $stmt = $db->prepare($sql); $stmt->execute($params);
    $groups = [];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) $groups[$row['option_group']][] = $row['option_value'];
    jsonResponse(['data' => $groups], 200);
}

if ($method === 'POST') {
    allowRole($user, ['ADMIN']);
    $group = trim($payload['group'] ?? '');
    $options = $payload['options'] ?? [];
    if (!preg_match('/^[a-z][a-z0-9_]{1,79}$/', $group)) jsonResponse(['error' => 'Invalid option group'], 422);
    if (!is_array($options)) jsonResponse(['error' => 'Options must be a list'], 422);
    $clean = [];
    foreach ($options as $value) {
        $value = trim((string)$value);
        if ($value !== '' && mb_strlen($value) <= 150 && !in_array(mb_strtolower($value), array_map('mb_strtolower', $clean), true)) $clean[] = $value;
    }
    if (!$clean) jsonResponse(['error' => 'At least one option is required'], 422);
    $db->beginTransaction();
    try {
        $db->prepare('DELETE FROM app_dropdown_options WHERE option_group=?')->execute([$group]);
        $insert = $db->prepare('INSERT INTO app_dropdown_options(option_group,option_value,sort_order) VALUES(?,?,?)');
        foreach ($clean as $index => $value) $insert->execute([$group, $value, $index + 1]);
        $db->commit();
    } catch (Throwable $error) {
        if ($db->inTransaction()) $db->rollBack();
        jsonResponse(['error' => 'Unable to save dropdown options'], 500);
    }
    jsonResponse(['message' => 'Dropdown options saved', 'data' => $clean], 200);
}

jsonResponse(['error' => 'Method not allowed'], 405);
?>
