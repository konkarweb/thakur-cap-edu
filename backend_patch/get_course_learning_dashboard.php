<?php
require_once API_ROOT . '/config/auth.php';
require_once API_ROOT . '/middlewares/RoleMiddleware.php';
require_once API_ROOT . '/utils/Response.php';
require_once API_ROOT . '/config/database.php';

allowRole(authenticate(), ['ADMIN']);
$courseId = (int)($_GET['course_id'] ?? 0);
$mode = $_GET['mode'] ?? '';
if ($courseId <= 0 || !in_array($mode, ['ebooks', 'attendance'], true)) {
    jsonResponse(['error' => 'A course and valid dashboard type are required'], 422);
}

$db = Database::connect();
$roster = $db->prepare("SELECT DISTINCT u.user_id AS student_id, u.full_name AS student_name
    FROM enrollments e JOIN users u ON e.student_id = u.user_id
    WHERE e.CourseID = ? AND e.is_active = 1 AND u.is_active = 1 ORDER BY u.full_name");
$roster->execute([$courseId]);
$students = array_column($roster->fetchAll(PDO::FETCH_ASSOC), null, 'student_id');

if ($mode === 'ebooks') {
    $itemsSql = "SELECT ebook_id AS lecture_id, book_name AS lecture_title, reading_due_date AS lecture_date
        FROM course_ebooks WHERE CourseID = ? AND is_active = 1 ORDER BY ebook_order, ebook_id";
    $progressSql = "SELECT ep.ebook_id AS item_id, ep.student_id, ep.watched_percent AS rec_watched_percent,
        ep.is_completed AS rec_is_completed
        FROM ebook_progress ep JOIN course_ebooks ce ON ce.ebook_id = ep.ebook_id
        WHERE ce.CourseID = ? AND ce.is_active = 1";
} else {
    $itemsSql = "SELECT lecture_id, lecture_title, lecture_date FROM lectures WHERE CourseID = ?
        ORDER BY lecture_date, lecture_id";
    $progressSql = "SELECT a.lecture_id AS item_id, a.student_id, a.status AS attendance_status
        FROM attendance a JOIN lectures l ON l.lecture_id = a.lecture_id WHERE l.CourseID = ?";
}
$itemsStmt = $db->prepare($itemsSql);
$itemsStmt->execute([$courseId]);
$items = $itemsStmt->fetchAll(PDO::FETCH_ASSOC);
$progressStmt = $db->prepare($progressSql);
$progressStmt->execute([$courseId]);
$progress = [];
foreach ($progressStmt as $row) {
    if (isset($students[$row['student_id']])) $progress[$row['item_id']][$row['student_id']] = $row;
}
foreach ($items as &$item) {
    $item['students'] = [];
    foreach ($students as $id => $student) {
        $item['students'][] = $student + ($progress[$item['lecture_id']][$id] ?? []);
    }
}
unset($item);
jsonResponse(['data' => $items], 200);
