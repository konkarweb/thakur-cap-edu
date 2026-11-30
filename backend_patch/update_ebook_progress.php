<?php
require_once API_ROOT . '/utils/LmsFeatures.php';

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";
require_once API_ROOT . "/utils/ProgressSnapshot.php";

$user = authenticate();
allowRole($user, ["STUDENT", "MONITOR", "ADMIN"]);


/**
 * Read Input
 */
$data = json_decode(file_get_contents("php://input"), true);

if (empty($data['progress_id'])) {
    jsonResponse(["error" => "progress_id is required"], 400);
}

$db = Database::connect();

/**
 * Check Ebook Exists
 */
$check = $db->prepare(
   "SELECT ep.progress_id, ep.student_id, ce.CourseID
     FROM ebook_progress ep
     INNER JOIN course_ebooks ce ON ce.ebook_id = ep.ebook_id
     WHERE ep.progress_id = ? AND ep.student_id = ?"
);

$check->execute([
    $data['progress_id'],
    $user['user_id']
]);

$progressRecord = $check->fetch(PDO::FETCH_ASSOC);
if (!$progressRecord) {
    jsonResponse(["error" => "Ebook Progress not found"], 404);
}


/**
 * Build Dynamic Update
 */
if ($user['role_name'] === 'STUDENT') requireStudentCourseAccess($db, (int)$user['user_id'], (int)$progressRecord['CourseID']);
if ($user['role_name'] === 'STUDENT') requireLmsFeature($db, (int)$progressRecord['CourseID'], LMS_EBOOKS);
$fields = [];
$params = [];

/**
 * Course Validation (if provided)
 */

if (!empty($data['last_watched_second'])) {
    $fields[] = "last_watched_second = ?";
    $params[] = $data['last_watched_second'];
}

if (array_key_exists('watched_percent', $data)) {
    $fields[] = "watched_percent = ?";
    $params[] = $data['watched_percent'];
}

if (array_key_exists('is_completed', $data)) {
    $fields[] = "is_completed = ?";
    $params[] = $data['is_completed'];
}

if (empty($fields)) {
    jsonResponse(["error" => "No fields provided to update"], 400);
}

$params[] = $data['progress_id'];

/**
 * Execute Update
 */
$sql = "
    UPDATE ebook_progress
    SET " . implode(", ", $fields) . "
    WHERE progress_id = ?
";

$stmt = $db->prepare($sql);
$stmt->execute($params);

recordProgressSnapshot($db, (int)$progressRecord['student_id'], (int)$progressRecord['CourseID']);

jsonResponse([
    "message" => "Ebook Progress updated successfully",
    "progress_id" => $data['progress_id']
], 200);
?>
