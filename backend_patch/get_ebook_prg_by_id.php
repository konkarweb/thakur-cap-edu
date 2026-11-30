<?php
require_once API_ROOT . '/utils/LmsFeatures.php';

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
$progress_id = $_GET['progress_id'] ?? null;
$student_id = $_GET['student_id'] ?? null;

if (empty($progress_id)) {
    jsonResponse(["error" => "Ebook Progress id is required"], 400);
}

$db = Database::connect();

/**
 * If MONITOR → check enrollment relation
 */


/**
 * Fetch User Info
 */
$stmt = $db->prepare("
    SELECT
        report.`enrollment_id`, report.`student_id`, report.`monitor_id`, report.`enrolled_on`, report.`enrolled_course_id`, report.`CourseID`, report.`CourseTitle`, report.`CourseSubTitle`, report.`CourseType`, report.`CourseStatus`, report.`ebook_id`, report.`book_name`, report.`video_id`, ce.video_id_english, report.`video_platform`, report.`duration_seconds`, report.`ebook_order`, report.`is_active`, report.`progress_id`, report.`last_watched_second`, report.`watched_percent`, report.`is_completed`, report.`completed_at`, report.`updated_at`
    FROM vw_student_course_ebook_report report
    INNER JOIN course_ebooks ce ON ce.ebook_id = report.ebook_id
    WHERE report.progress_id = ?
    AND report.student_id = ?
");


$stmt->execute([$progress_id, $student_id]);

$userData = $stmt->fetch();


if (!$userData) {
    jsonResponse(["error" => "Data not found"], 404);
}

if ($authUser['role_name'] === 'MONITOR' && $authUser['user_id'] != $userData['monitor_id']) {

  
        jsonResponse([
            "error" => "Access denied. "
        ], 403);

}





if ($authUser['role_name'] === 'STUDENT' && $authUser['user_id'] != $userData['student_id']) {

  
        jsonResponse([
            "error" => "Access denied."
        ], 403);

}



if ($authUser['role_name'] === 'STUDENT') requireStudentCourseAccess($db, (int)$authUser['user_id'], (int)$userData['CourseID']);
if ($authUser['role_name'] === 'STUDENT') requireLmsFeature($db, (int)$userData['CourseID'], LMS_EBOOKS);
jsonResponse([
    "data" => $userData
], 200);

?>
