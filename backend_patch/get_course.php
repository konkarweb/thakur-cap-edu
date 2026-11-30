<?php

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
allowRole($user, ["ADMIN", "MONITOR"]);

if (empty($_GET['CourseID'])) {
    jsonResponse(["error" => "CourseID is required"], 400);
}

$CourseID  = (int)$_GET['CourseID'];

$db = Database::connect();

if ($user['role_name'] === 'MONITOR') {
    $access=$db->prepare('SELECT 1 FROM enrollments WHERE CourseID=? AND monitor_id=? LIMIT 1');
    $access->execute([$CourseID,$user['user_id']]);
    if(!$access->fetchColumn())jsonResponse(['error'=>'Access denied'],403);
}

/**
 * Fetch Assignment
 */
$selectFields = $user['role_name'] === 'MONITOR'
    ? 'CourseID,CourseTitle,CourseSubTitle,CourseType,CourseDesc,CourseDate,CourseLocation,CourseBy,Language,Time,Completed,ZoomLink,CourseStatus,CourseTemplate'
    : '*';
$stmt = $db->prepare("
    SELECT $selectFields
    FROM Courses
    WHERE CourseID  = ?
");
$stmt->execute([$CourseID]);

$Course = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$Course) {
    jsonResponse(["error" => "Course not found"], 404);
}

require_once API_ROOT . '/utils/LmsFeatures.php';
$Course['lms_features'] = lmsCourseFeatures($db, $CourseID);
jsonResponse([
    "data" => $Course
], 200);

?>
