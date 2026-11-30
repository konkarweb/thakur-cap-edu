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
allowRole($authUser, ["ADMIN", "MONITOR", "STUDENT"]);

/**
 * Validate user_id
 */
$enrollment_id = $_GET['enrollment_id'] ?? null;

if (empty($enrollment_id)) {
    jsonResponse(["error" => "Enrollment id is required"], 400);
}

$db = Database::connect();

/**
 * If MONITOR → check enrollment relation
 */
if ($authUser['role_name'] === 'MONITOR') {

    $check = $db->prepare("
        SELECT 1
        FROM enrollments
        WHERE enrollment_id = ?
          AND monitor_id = ?
        LIMIT 1
    ");
    $check->execute([
        $enrollment_id,
        $authUser['user_id']
    ]);

    if (!$check->fetch()) {
        jsonResponse([
            "error" => "Access denied. Student is not assigned to this monitor."
        ], 403);
    }
}

if ($authUser['role_name'] === 'STUDENT') {

    $check = $db->prepare("
        SELECT CourseID
        FROM enrollments
        WHERE enrollment_id = ?
          AND student_id = ?
          AND is_active = 1
        LIMIT 1
    ");
    $check->execute([
        $enrollment_id,
        $authUser['user_id']
    ]);

    if (!($courseId = $check->fetchColumn())) {
        jsonResponse([
            "error" => "Access denied."
        ], 403);
    }
    require_once API_ROOT . '/utils/LmsFeatures.php';
    if ($authUser['role_name'] === 'STUDENT') requireStudentCourseAccess($db, (int)$authUser['user_id'], (int)$courseId);
    if (!(lmsCourseFeatures($db, (int)$courseId) & LMS_LECTURES)) jsonResponse(['data' => []], 200);
}


/**
 * Fetch User Info
 */
$stmt = $db->prepare("
    SELECT
        `enrollment_id`, `student_id`, `monitor_id`, `CourseID`, `enrolled_on`, `CourseTitle`, `CourseSubTitle`, `CourseType`, `Language`, `CourseStatus`, `lecture_id`, `lecture_title`, `lecture_date`, `lecture_time`, `lecture_created_at`, `attendance_id`, `attendance_status`, `marked_by`, `marked_on`, `rec_last_watched_second`, `rec_watched_percent`, (SELECT a.rec_watch_seconds FROM attendance a WHERE a.attendance_id = report.attendance_id) AS rec_watch_seconds, `rec_is_completed`, `video_id`, `video_platform`, `tag`
    FROM vw_student_lecture_attendance_report report
    WHERE enrollment_id = ?
    ORDER BY `lecture_date` DESC, `lecture_id` DESC 
");


$stmt->execute([$enrollment_id]);

$lectureAttdns = $stmt->fetchAll(PDO::FETCH_ASSOC);

if (!$lectureAttdns) {
    jsonResponse(["error" => "Data not found"], 404);
}

jsonResponse([
     "enrollment_id" => $enrollment_id,
    "count" => count($lectureAttdns),
    "data" => $lectureAttdns
], 200);

?>
