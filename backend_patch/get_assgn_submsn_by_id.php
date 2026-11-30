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
$submission_id = $_GET['submission_id'] ?? null;

if (empty($submission_id)) {
    jsonResponse(["error" => "Submission id is required"], 400);
}

$db = Database::connect();


$stmt = $db->prepare("
    SELECT
        `enrollment_id`, `student_id`, `monitor_id`, `enrolled_on`, `enrolled_course_id`, `course_id`, `CourseTitle`, `CourseSubTitle`, `CourseType`, `CourseDesc`, `CourseDate`, `CourseLocation`, `CourseBy`, `Language`, `Fees`, `course_time`, `course_completed`, `ZoomLink`, `CourseStatus`, `chapter_id`, `chapter_title`, `chapter_sub_title`, `chapter_order`, `chapter_is_active`, `assignment_id`, `assignment_title`, `assignment_description`, `due_date`, `assignment_is_active`, `assignment_created_at`, `image1`, `image2`, `image3`, `image4`, `image5`, `image6`, `image7`, `submission_id`, `submission_status`, `submitted_on`, `last_updated` 
    FROM vw_student_course_assignment_report
    WHERE submission_id = ?
");


$stmt->execute([$submission_id]);



$submission = $stmt->fetch();

if (!$submission) {
    jsonResponse(["error" => "Data not found"], 404);
}


if ($authUser['role_name'] === 'MONITOR' &&  $submission['monitor_id'] != $authUser['user_id']) {

jsonResponse([
            "error" => "Access denied. Student is not assigned to this monitor."
        ], 403);
   
}

if ($authUser['role_name'] === 'STUDENT' &&  $submission['student_id'] != $authUser['user_id']) {

jsonResponse([
            "error" => "Access denied. Student is not assigned to this monitor."
        ], 403);
   
}



if ($authUser['role_name'] === 'STUDENT') requireStudentCourseAccess($db, (int)$authUser['user_id'], (int)$submission['course_id']);
if ($authUser['role_name'] === 'STUDENT') requireLmsFeature($db, (int)$submission['course_id'], LMS_ASSIGNMENTS);
jsonResponse([
    "data" => $submission
], 200);


?>
