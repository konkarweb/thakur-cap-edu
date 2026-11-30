<?php
require_once API_ROOT . '/utils/LmsFeatures.php';

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";
require_once API_ROOT . "/utils/EbookSchedule.php";

/**
 * Authenticate User
 */
$authUser = authenticate();

/**
 * Allow ADMIN & MONITOR only
 */
allowRole($authUser, ["ADMIN", "MONITOR", "STUDENT"]);

/**
 * Validate user_id
 */
$enrollment_id = $_GET['enrollment_id'] ?? null;

if (empty($enrollment_id)) {
    jsonResponse(["error" => "Enrollment id is required"], 400);
}

$db = Database::connect();
$enrollmentStmt = $db->prepare("SELECT student_id, CourseID, monitor_id, is_active FROM enrollments WHERE enrollment_id = ?");
$enrollmentStmt->execute([$enrollment_id]);
$enrollment = $enrollmentStmt->fetch(PDO::FETCH_ASSOC);
if (!$enrollment) jsonResponse(["error" => "Enrollment not found"], 404);

/**
 * If MONITOR → check enrollment relation
 */
if ($authUser['role_name'] === 'MONITOR') {

    if ((int)$enrollment['monitor_id'] !== (int)$authUser['user_id']) {
        jsonResponse([
            "error" => "Access denied. Student is not assigned to this monitor."
        ], 403);
    }
}

if ($authUser['role_name'] === 'STUDENT') {

    if ((int)$enrollment['student_id'] !== (int)$authUser['user_id'] || (int)$enrollment['is_active'] !== 1) {
        jsonResponse([
            "error" => "Access denied. "
        ], 403);
    }
}

if ($authUser['role_name'] === 'STUDENT') requireStudentCourseAccess($db, (int)$authUser['user_id'], (int)$enrollment['CourseID']);
if ($authUser['role_name'] === 'STUDENT' && !(lmsCourseFeatures($db, (int)$enrollment['CourseID']) & LMS_EBOOKS)) {
    jsonResponse(['data' => []], 200);
}

$sync = $db->prepare("INSERT INTO ebook_progress (ebook_id, student_id) SELECT ce.ebook_id, ? FROM course_ebooks ce WHERE ce.CourseID = ? AND ce.is_active = 1 AND NOT EXISTS (SELECT 1 FROM ebook_progress ep WHERE ep.ebook_id = ce.ebook_id AND ep.student_id = ?)");
$sync->execute([$enrollment['student_id'], $enrollment['CourseID'], $enrollment['student_id']]);

$stmt = $db->prepare("
    SELECT
        e.enrollment_id, e.student_id, e.monitor_id, e.enrolled_on, e.CourseID AS enrolled_course_id,
        c.CourseID, c.CourseTitle, c.CourseSubTitle, c.CourseType, c.Language, c.Fees, c.CourseStatus,
        ce.ebook_id, ce.book_name, ce.video_id, ce.video_id_english, ce.video_platform, ce.duration_seconds,
        ce.ebook_order, ce.is_active, ce.reading_start_date, ce.reading_due_date, ep.progress_id, COALESCE(ep.last_watched_second,0) last_watched_second,
        COALESCE(ep.watched_percent,0) watched_percent, COALESCE(ep.is_completed,0) is_completed,
        ep.completed_at, ep.updated_at
    FROM enrollments e
    INNER JOIN Courses c ON c.CourseID=e.CourseID
    INNER JOIN course_ebooks ce ON ce.CourseID=e.CourseID AND ce.is_active=1
    INNER JOIN ebook_progress ep ON ep.ebook_id=ce.ebook_id AND ep.student_id=e.student_id
    WHERE e.enrollment_id = ?
    ORDER BY ce.ebook_order, ce.ebook_id
");


$stmt->execute([$enrollment_id]);

$ebookPrg = $stmt->fetchAll(PDO::FETCH_ASSOC);

foreach ($ebookPrg as &$book) {
    $actual = (float)$book['watched_percent'];
    $expected = ebookExpectedPercent($book['reading_start_date'], $book['reading_due_date']);
    $book['expected_percent'] = $expected;
    $book['schedule_score'] = ebookScheduleScore($actual, $expected);
    $book['schedule_status'] = ebookScheduleStatus($actual, $expected);
}
unset($book);

jsonResponse([
     "enrollment_id" => $enrollment_id,
    "count" => count($ebookPrg),
    "data" => $ebookPrg
], 200);

?>
