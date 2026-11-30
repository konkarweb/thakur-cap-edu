<?php
require_once API_ROOT . '/utils/LmsFeatures.php';

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
allowRole($user, ["ADMIN", "MONITOR"]);

$studentId = isset($_GET['student_id']) ? (int)$_GET['student_id'] : 0;
$courseId = isset($_GET['course_id']) ? (int)$_GET['course_id'] : 0;
$dateFrom = $_GET['date_from'] ?? '';
$dateTo = $_GET['date_to'] ?? '';
if ($studentId <= 0) jsonResponse(["error" => "student_id is required"], 400);

foreach ([$dateFrom, $dateTo] as $date) {
    if ($date !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
        jsonResponse(["error" => "Dates must use YYYY-MM-DD format"], 400);
    }
}

if ($dateFrom !== '' && $dateTo !== '' && $dateFrom > $dateTo) {
    jsonResponse(["error" => "date_from cannot be after date_to"], 400);
}

$db = Database::connect();
if ($user['role_name'] === 'MONITOR') {
    $check = $db->prepare("SELECT 1 FROM enrollments WHERE student_id = ? AND monitor_id = ? LIMIT 1");
    $check->execute([$studentId, $user['user_id']]);
    if (!$check->fetch()) jsonResponse(["error" => "Access denied"], 403);
}

$snapshotRows = "(SELECT s.*, COALESCE(o.lms_features,15) AS lms_features
    FROM student_progress_snapshots s LEFT JOIN Courses c ON c.CourseID=s.CourseID
    LEFT JOIN course_offerings o ON o.course_type=c.CourseType) snapshots";
$scoreSql = lmsSnapshotScoreSql('lms_features');
$where = "student_id = ?";
$params = [$studentId];
if ($courseId > 0) { $where .= " AND CourseID = ?"; $params[] = $courseId; }
if ($dateFrom !== '') { $where .= " AND snapshot_date >= ?"; $params[] = $dateFrom; }
if ($dateTo !== '') { $where .= " AND snapshot_date <= ?"; $params[] = $dateTo; }

$weeklyWindow = ($dateFrom === '' && $dateTo === '') ? " AND snapshot_date >= DATE_SUB(CURDATE(), INTERVAL 12 WEEK)" : "";
$monthlyWindow = ($dateFrom === '' && $dateTo === '') ? " AND snapshot_date >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)" : "";

$daily = $db->prepare("
    SELECT snapshot_date, ROUND(AVG($scoreSql), 1) overall_progress,
           ROUND(AVG(recording_progress), 1) recording_progress, ROUND(AVG(ebook_progress), 1) ebook_progress,
           ROUND(AVG(assignment_progress), 1) assignment_progress, ROUND(AVG(attendance_progress), 1) attendance_progress
    FROM $snapshotRows WHERE $where
    GROUP BY snapshot_date ORDER BY snapshot_date
");
$daily->execute($params);

$weekly = $db->prepare("
    SELECT CONCAT(YEAR(snapshot_date), '-W', LPAD(WEEK(snapshot_date, 3), 2, '0')) label,
           MIN(snapshot_date) period_start, ROUND(AVG($scoreSql), 1) overall_progress,
           ROUND(AVG(ebook_progress), 1) ebook_schedule_score
    FROM $snapshotRows WHERE $where $weeklyWindow
    GROUP BY YEAR(snapshot_date), WEEK(snapshot_date, 3) ORDER BY period_start
");
$weekly->execute($params);

$monthly = $db->prepare("
    SELECT DATE_FORMAT(snapshot_date, '%b %Y') label, MIN(snapshot_date) period_start,
           ROUND(AVG($scoreSql), 1) overall_progress,
           ROUND(AVG(ebook_progress), 1) ebook_schedule_score
    FROM $snapshotRows WHERE $where $monthlyWindow
    GROUP BY YEAR(snapshot_date), MONTH(snapshot_date) ORDER BY period_start
");
$monthly->execute($params);

jsonResponse(["daily" => $daily->fetchAll(PDO::FETCH_ASSOC), "weekly" => $weekly->fetchAll(PDO::FETCH_ASSOC), "monthly" => $monthly->fetchAll(PDO::FETCH_ASSOC)], 200);

?>
