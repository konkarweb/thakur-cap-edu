<?php
require_once API_ROOT . '/utils/LmsFeatures.php';

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
allowRole($user, ["ADMIN", "MONITOR", "STUDENT"]);

if (empty($_GET['chapter_id'])) {
    jsonResponse(["error" => "chapter_id is required"], 400);
}

$chapterId = (int)$_GET['chapter_id'];

$db = Database::connect();

/**
 * Check Chapter Exists
 */
$checkChapter = $db->prepare("
    SELECT CourseID 
    FROM chapters 
    WHERE chapter_id = ? AND is_active = 1
");
$checkChapter->execute([$chapterId]);

$courseId = $checkChapter->fetchColumn();
if (!$courseId) {
    jsonResponse(["error" => "Chapter not found"], 404);
}

if ($user['role_name'] === 'STUDENT') requireStudentCourseAccess($db, (int)$user['user_id'], (int)$courseId);
if ($user['role_name'] === 'STUDENT') requireLmsFeature($db, (int)$courseId, LMS_CHAPTERS);

/**
 * Fetch Topics
 */
$stmt = $db->prepare("
    SELECT
        topic_id,
        chapter_id,
        topic_title,
        topic_content,
        pdf_url,
        topic_order,
        is_active
    FROM topics
    WHERE chapter_id = ?
      AND is_active = 1
    ORDER BY topic_order ASC
");

$stmt->execute([$chapterId]);
$topics = $stmt->fetchAll(PDO::FETCH_ASSOC);

/**
 * Decode JSON content
 */
foreach ($topics as &$topic) {
    $topic['topic_content'] = $topic['topic_content']
        ? json_decode($topic['topic_content'], true)
        : null;
}

jsonResponse([
    "chapter_id" => $chapterId,
    "total_topics" => count($topics),
    "topics" => $topics
], 200);
?>
