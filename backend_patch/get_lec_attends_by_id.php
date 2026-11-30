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
$attendance_id = $_GET['attendance_id'] ?? null;

if (empty($attendance_id)) {
    jsonResponse(["error" => "Attendance id is required"], 400);
}

$db = Database::connect();


$stmt = $db->prepare("
    SELECT
       `enrollment_id`, `student_id`, `monitor_id`, `CourseID`, `enrolled_on`, `CourseTitle`, `CourseSubTitle`, `CourseType`, `Language`, `CourseStatus`, `lecture_id`, `lecture_title`, `lecture_date`, `lecture_time`, `lecture_created_at`, `attendance_id`, `attendance_status`, `marked_by`, `marked_on`, `rec_last_watched_second`, `rec_watched_percent`, (SELECT a.rec_watch_seconds FROM attendance a WHERE a.attendance_id = report.attendance_id) AS rec_watch_seconds, `rec_is_completed`, `video_id`, `video_platform`
    FROM vw_student_lecture_attendance_report report
    WHERE attendance_id = ?
");


$stmt->execute([$attendance_id]);



$attendance = $stmt->fetch();

if (!$attendance) {
    jsonResponse(["error" => "Data not found"], 404);
}


if ($authUser['role_name'] === 'MONITOR' &&  $attendance['monitor_id'] != $authUser['user_id']) {

jsonResponse([
            "error" => "Access denied. Student is not assigned to this monitor."
        ], 403);
   
}

if ($authUser['role_name'] === 'STUDENT' &&  $attendance['student_id'] != $authUser['user_id']) {

jsonResponse([
            "error" => "Access denied."
        ], 403);
   
}





if ($authUser['role_name'] === 'STUDENT') {
    require_once API_ROOT . '/utils/LmsFeatures.php';
    if ($authUser['role_name'] === 'STUDENT') requireStudentCourseAccess($db, (int)$authUser['user_id'], (int)$attendance['CourseID']);
    requireLmsFeature($db, (int)$attendance['CourseID'], LMS_LECTURES);
}
jsonResponse([
    "data" => $attendance
], 200);


?>
