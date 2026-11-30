<?php
require_once API_ROOT . '/config/auth.php';
require_once API_ROOT . '/middlewares/RoleMiddleware.php';
require_once API_ROOT . '/utils/Response.php';
require_once API_ROOT . '/config/database.php';

allowRole(authenticate(), ['ADMIN']);
$db = Database::connect();
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);
    $id = (int)($data['lecture_id'] ?? 0);
    $videoId = $data['video_id'] ?? '';
    $duration = filter_var($data['duration'] ?? null, FILTER_VALIDATE_INT);
    if ($id <= 0 || !is_string($videoId) || !preg_match('/^[A-Za-z0-9_-]{11}$/D', $videoId) ||
        !$duration || $duration > 86400) {
        jsonResponse(['error' => 'A valid video and recording length are required.'], 422);
    }
    $stmt = $db->prepare('UPDATE lectures SET recording_duration_seconds = ?, recording_duration_video_hash = ?
        WHERE lecture_id = ? AND BINARY TRIM(video_id) = ?');
    $hash = hash('sha256', $videoId);
    $stmt->execute([$duration, $hash, $id, $videoId]);
    $check = $db->prepare('SELECT recording_duration_seconds FROM lectures WHERE lecture_id = ?
        AND BINARY TRIM(video_id) = ? AND recording_duration_video_hash = ?');
    $check->execute([$id, $videoId, $hash]);
    $saved = $check->fetchColumn();
    if ($saved === false) jsonResponse(['error' => 'The recording changed. Reload the course and try again.'], 409);
    jsonResponse(['recording_duration_seconds' => (int)$saved], 200);
}
$courseId = (int)($_GET['course_id'] ?? 0);
if ($courseId <= 0) jsonResponse(['error' => 'A course is required'], 422);
$stmt = $db->prepare("SELECT DISTINCT u.user_id AS student_id, u.full_name AS student_name
    FROM enrollments e JOIN users u ON u.user_id = e.student_id
    WHERE e.CourseID = ? AND e.is_active = 1 AND u.is_active = 1 ORDER BY u.full_name");
$stmt->execute([$courseId]);
$students = array_column($stmt->fetchAll(PDO::FETCH_ASSOC), null, 'student_id');
$stmt = $db->prepare("SELECT lecture_id, lecture_title, lecture_date, TRIM(video_id) AS video_id,
    CASE WHEN recording_duration_video_hash = SHA2(TRIM(video_id), 256)
        THEN recording_duration_seconds END AS recording_duration_seconds
    FROM lectures
    WHERE CourseID = ? AND TRIM(COALESCE(video_id, '')) <> '' ORDER BY lecture_date, lecture_id");
$stmt->execute([$courseId]);
$lectures = $stmt->fetchAll(PDO::FETCH_ASSOC);
$stmt = $db->prepare("SELECT a.lecture_id, a.student_id, a.rec_watched_percent, a.rec_watch_seconds, a.rec_is_completed
    FROM attendance a JOIN lectures l ON l.lecture_id = a.lecture_id
    WHERE l.CourseID = ? AND TRIM(COALESCE(l.video_id, '')) <> ''");
$stmt->execute([$courseId]);
$progress = [];
foreach ($stmt as $row) {
    if (isset($students[$row['student_id']])) $progress[$row['lecture_id']][$row['student_id']] = $row;
}
foreach ($lectures as &$lecture) {
    $lecture['students'] = [];
    foreach ($students as $id => $student) {
        $lecture['students'][] = $student + ($progress[$lecture['lecture_id']][$id] ?? [
            'rec_watched_percent' => 0, 'rec_watch_seconds' => null, 'rec_is_completed' => 0,
        ]);
    }
}
unset($lecture);
jsonResponse(['data' => $lectures], 200);
