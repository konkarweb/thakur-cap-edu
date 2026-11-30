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
          AND student_id = ? AND is_active = 1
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
    if ($authUser['role_name'] === 'STUDENT') requireStudentCourseAccess($db, (int)$authUser['user_id'], (int)$courseId);
    if (!(lmsCourseFeatures($db, (int)$courseId) & LMS_ASSIGNMENTS)) jsonResponse(['data' => []], 200);
}

/**
 * Fetch User Info
 */
$stmt = $db->prepare("
    SELECT
        `enrollment_id`, `student_id`, `monitor_id`, `enrolled_on`, `enrolled_course_id`, `course_id`, `CourseTitle`, `CourseSubTitle`, `CourseType`, `CourseDesc`, `CourseDate`, `CourseLocation`, `CourseBy`, `Language`, `Fees`, `course_time`, `course_completed`, `ZoomLink`, `CourseStatus`, `chapter_id`, `chapter_title`, `chapter_sub_title`, `chapter_order`, `chapter_is_active`, `assignment_id`, `assignment_title`, `assignment_description`, `due_date`, `assignment_is_active`, `assignment_created_at`, `image1`, `image2`, `image3`, `image4`, `image5`, `image6`, `image7`, `submission_id`, `submission_status`, `submitted_on`, `last_updated` 
    FROM vw_student_course_assignment_report
    WHERE enrollment_id = ?
      AND assignment_id IS NOT NULL
      AND assignment_is_active = 1
");


$stmt->execute([$enrollment_id]);

$assignments = $stmt->fetchAll(PDO::FETCH_ASSOC);

if (!$assignments) {
    jsonResponse(["error" => "Data not found"], 404);
}

jsonResponse([
     "enrollment_id" => $enrollment_id,
    "count" => count($assignments),
    "data" => $assignments
], 200);

?>
