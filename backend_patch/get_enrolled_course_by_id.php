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
allowRole($authUser, ["ADMIN", "MONITOR"]);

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
        CourseDate,
        monitor_id,
        monitor_name,
        monitor_email
    FROM vw_students_enrollments
    WHERE enrollment_id = ?
");
$stmt->execute([$enrollment_id]);

$userData = $stmt->fetch();

if (!$userData) {
    jsonResponse(["error" => "Data not found"], 404);
}

require_once API_ROOT . '/utils/LmsFeatures.php';
$userData['lms_features'] = lmsCourseFeatures($db, (int)$userData['CourseID']);
jsonResponse(['data' => $userData], 200);

?>
