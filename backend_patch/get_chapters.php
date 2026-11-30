<?php
require_once API_ROOT . '/utils/LmsFeatures.php';

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

/**
 * Authenticate User (All roles allowed)
 */
$user = authenticate();

/**
 * Validate CourseID
 */
$courseId = $_GET['CourseID'] ?? null;

if (empty($courseId)) {
    jsonResponse(["error" => "CourseID is required"], 400);
}

$db = Database::connect();

/**
 * Check Course Exists
 */
$courseCheck = $db->prepare("SELECT CourseID FROM Courses WHERE CourseID = ?");
$courseCheck->execute([$courseId]);

if (!$courseCheck->fetch()) {
    jsonResponse(["error" => "Course not found"], 404);
}

if ($user['role_name'] === 'STUDENT') requireStudentCourseAccess($db, (int)$user['user_id'], (int)$courseId);
if ($user['role_name'] === 'STUDENT') requireLmsFeature($db, (int)$courseId, LMS_CHAPTERS);

/**
 * Fetch Chapters
 * - Only active chapters
 * - Ordered properly
 */
$stmt = $db->prepare("
    SELECT
        chapter_id,
        CourseID,
        chapter_title,
        chapter_sub_title,
        chapter_order,
        is_active
    FROM chapters
    WHERE CourseID = ?
      AND is_active = 1
    ORDER BY chapter_order ASC
");

$stmt->execute([$courseId]);

$chapters = $stmt->fetchAll();

jsonResponse([
    "count" => count($chapters),
    "data"  => $chapters
], 200);

?>
