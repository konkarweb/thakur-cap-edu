<?php

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
allowRole($user, ["ADMIN"]);
$data = json_decode(file_get_contents("php://input"), true) ?: [];
$courseType = trim($data['course_type'] ?? '');
if ($courseType === '') jsonResponse(["error" => "course_type is required"], 400);

$db = Database::connect();
$usage = $db->prepare("SELECT COUNT(*) FROM Courses WHERE CourseType = ?");
$usage->execute([$courseType]);
$courseCount = (int)$usage->fetchColumn();
if ($courseCount > 0) {
    jsonResponse(["error" => "Cannot delete this course type because {$courseCount} course(s) currently use it. Reassign or delete those courses first."], 409);
}

$db->beginTransaction();
try {
    $deleteOffering = $db->prepare("DELETE FROM course_offerings WHERE course_type = ?");
    $deleteOffering->execute([$courseType]);
    if ($deleteOffering->rowCount() === 0) {
        $db->rollBack();
        jsonResponse(["error" => "Course offering not found"], 404);
    }
    $deleteType = $db->prepare("DELETE FROM CourseType WHERE CourseType = ?");
    $deleteType->execute([$courseType]);
    $db->commit();
    jsonResponse(["message" => "Course offering and course type deleted", "course_type" => $courseType], 200);
} catch (Throwable $error) {
    if ($db->inTransaction()) $db->rollBack();
    error_log("Delete course offering failed: " . $error->getMessage());
    jsonResponse(["error" => "Unable to delete course offering"], 500);
}
