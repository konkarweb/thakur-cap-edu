<?php
require_once API_ROOT . '/config/auth.php';
require_once API_ROOT . '/middlewares/RoleMiddleware.php';
require_once API_ROOT . '/utils/Response.php';

$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'POST'], true)) jsonResponse(['error' => 'Method not allowed'], 405);
$user = authenticate();
$db = Database::connect();

if ($method === 'POST') {
    // Use the authenticated account and server clock. Simultaneous tabs and devices
    // can record at most one active minute per account in each UTC minute bucket.
    $minute = intdiv(time(), 60) * 60;
    $stmt = $db->prepare('INSERT INTO lms_usage_minutes (user_id, minute_start) VALUES (?, ?)
        ON DUPLICATE KEY UPDATE minute_start = lms_usage_minutes.minute_start');
    $stmt->execute([(int)$user['user_id'], $minute]);
    jsonResponse(['recorded' => true]);
}

allowRole($user, ['ADMIN']);
$zone = new DateTimeZone('Asia/Kolkata');
$today = new DateTimeImmutable('today', $zone);
$week = $today->modify('monday this week');
$month = $today->modify('first day of this month');
$nextDay = $today->modify('+1 day')->getTimestamp();
$date = static function ($value) use ($zone) {
    if (!is_string($value) || !preg_match('/^\d{4}-\d{2}-\d{2}$/D', $value)) return null;
    $parsed = DateTimeImmutable::createFromFormat('!Y-m-d', $value, $zone);
    return $parsed && $parsed->format('Y-m-d') === $value ? $parsed : null;
};

if (isset($_GET['student_id'])) {
    $id = filter_var($_GET['student_id'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $from = $date($_GET['from'] ?? $month->format('Y-m-d'));
    $to = $date($_GET['to'] ?? $today->format('Y-m-d'));
    if (!$id || !$from || !$to || $from > $to || $to > $today || $from->diff($to)->days >= 366) {
        jsonResponse(['error' => 'Select a valid date range of up to 366 days, ending no later than today.'], 422);
    }
    $student = $db->prepare("SELECT u.user_id FROM users u JOIN roles r ON r.role_id = u.role_id
        WHERE u.user_id = ? AND r.role_name = 'STUDENT'");
    $student->execute([$id]);
    if (!$student->fetchColumn()) jsonResponse(['error' => 'Student not found'], 404);
    $stmt = $db->prepare('SELECT COUNT(*) FROM lms_usage_minutes WHERE user_id = ?');
    $stmt->execute([$id]);
    $lifetime = (int)$stmt->fetchColumn();
    // IST is fixed at UTC+05:30. Derive dates without depending on the DB time zone.
    $stmt = $db->prepare('SELECT FLOOR((minute_start + 19800) / 86400) AS day_number,
        COUNT(*) AS active_minutes, MAX(minute_start) AS last_active
        FROM lms_usage_minutes WHERE user_id = ? AND minute_start >= ? AND minute_start < ?
        GROUP BY day_number ORDER BY day_number DESC');
    $stmt->execute([$id, $from->getTimestamp(), $to->modify('+1 day')->getTimestamp()]);
    $days = [];
    $total = 0;
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $minutes = (int)$row['active_minutes'];
        $total += $minutes;
        $days[] = ['date' => gmdate('Y-m-d', (int)$row['day_number'] * 86400),
            'active_minutes' => $minutes, 'last_active' => (int)$row['last_active']];
    }
    jsonResponse(['total_minutes' => $total, 'all_time_minutes' => $lifetime, 'days' => $days]);
}

$period = $_GET['period'] ?? 'week';
$starts = ['today' => $today->getTimestamp(), 'week' => $week->getTimestamp(), 'month' => $month->getTimestamp()];
if (!is_string($period) || !isset($starts[$period])) jsonResponse(['error' => 'Invalid period'], 422);
$stmt = $db->prepare('SELECT COALESCE(SUM(m.minute_start >= ?), 0) AS today,
    COALESCE(SUM(m.minute_start >= ?), 0) AS week,
    COALESCE(SUM(m.minute_start >= ?), 0) AS month
    FROM lms_usage_minutes m JOIN users u ON u.user_id = m.user_id
    WHERE m.minute_start >= ? AND m.minute_start < ?');
$stmt->execute([$starts['today'], $starts['week'], $starts['month'], min($starts), $nextDay]);
$totals = array_map('intval', $stmt->fetch(PDO::FETCH_ASSOC));
$stmt = $db->prepare("SELECT u.user_id, u.full_name, r.role_name, COUNT(*) AS active_minutes
    FROM lms_usage_minutes m JOIN users u ON u.user_id = m.user_id
    JOIN roles r ON r.role_id = u.role_id
    WHERE m.minute_start >= ? AND m.minute_start < ? AND r.role_name NOT IN ('ADMIN', 'SUPER_ADMIN')
    GROUP BY u.user_id, u.full_name, r.role_name
    ORDER BY active_minutes DESC, u.full_name, u.user_id LIMIT 10");
$stmt->execute([$starts[$period], $nextDay]);
jsonResponse(['totals' => $totals, 'top_users' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
