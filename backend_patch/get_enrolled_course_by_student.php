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
allowRole($authUser, ["ADMIN", "MONITOR","STUDENT"]);

/**
 * Validate user_id
 */
$userId = $_GET['user_id'] ?? null;

if (empty($userId)) {
    jsonResponse(["error" => "user_id is required"], 400);
}

$db = Database::connect();

/**
 * If MONITOR → check enrollment relation
 */
if ($authUser['role_name'] === 'MONITOR' ) {

    $check = $db->prepare("
        SELECT 1
        FROM enrollments
        WHERE student_id = ?
          AND monitor_id = ?
        LIMIT 1
    ");
    $check->execute([
        $userId,
        $authUser['user_id']
    ]);

    if (!$check->fetch()) {
        jsonResponse([
            "error" => "Access denied. Student is not assigned to this monitor."
        ], 403);
    }
}

//print_r($authUser);
if ($authUser['role_name'] == 'STUDENT' && $authUser['user_id'] != $userId ) {
  //  exit();
        jsonResponse([
            "error" => "Access denied."
        ], 403);
}

/**
 * Fetch User Info
 */
$stmt = $db->prepare("
    SELECT
        enrollment_id,
        student_id,
        CourseID,
        CourseTitle,
        CourseType,
        COALESCE((SELECT o.lms_features FROM course_offerings o WHERE o.course_type = vw_students_enrollments.CourseType LIMIT 1), 15) AS lms_features,
        CourseDate,
        monitor_id,
        monitor_name,
        monitor_email
    FROM vw_students_enrollments
    WHERE student_id = ?
      AND (
        ? <> 'STUDENT'
        OR EXISTS (
          SELECT 1 FROM enrollments active_enrollment
          JOIN Courses active_course ON active_course.CourseID = active_enrollment.CourseID
          WHERE active_enrollment.enrollment_id = vw_students_enrollments.enrollment_id
            AND active_enrollment.is_active = 1
            AND COALESCE(active_course.CourseStatus, '') <> '0'
        )
      )
");
$stmt->execute([$userId, $authUser['role_name']]);

$userData = $stmt->fetchAll(PDO::FETCH_ASSOC);

if (empty($userData) && $authUser['role_name'] !== 'STUDENT') {
    jsonResponse(["error" => "No enrolled courses found"], 404);
}

jsonResponse([
    "data" => $userData
], 200);

?>
