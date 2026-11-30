<?php
require_once API_ROOT . '/config/auth.php';
require_once API_ROOT . '/middlewares/RoleMiddleware.php';
require_once API_ROOT . '/utils/Response.php';
require_once API_ROOT . '/config/database.php';
require_once API_ROOT . '/utils/ProgressSnapshot.php';

$user = authenticate();
allowRole($user, ['STUDENT']);
$data = json_decode(file_get_contents('php://input'), true);
$id = (int)($data['attendance_id'] ?? 0);
$duration = (float)($data['duration'] ?? 0);
$samples = $data['samples'] ?? null;
if (!$id || $duration <= 0 || $duration > 86400 || !is_array($samples) || count($samples) > 30) {
    jsonResponse(['error' => 'Valid playback samples are required'], 422);
}

$db = Database::connect();
$db->beginTransaction();
try {
    $stmt = $db->prepare("SELECT a.rec_watch_seconds, a.rec_watch_ranges, l.CourseID, l.lecture_id, l.video_id,
        COALESCE(o.lms_features, 15) AS lms_features
        FROM attendance a JOIN lectures l ON l.lecture_id = a.lecture_id
        JOIN Courses c ON c.CourseID = l.CourseID
        LEFT JOIN course_offerings o ON o.course_type = c.CourseType
        WHERE a.attendance_id = ? AND a.student_id = ? AND l.video_id <> ''
        AND COALESCE(c.CourseStatus, '') <> '0'
        AND EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id = a.student_id
            AND e.CourseID = l.CourseID AND e.is_active = 1)
        FOR UPDATE");
    $stmt->execute([$id, $user['user_id']]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        $db->rollBack();
        jsonResponse(['error' => 'Recording not found'], 404);
    }
    if (!((int)$row['lms_features'] & LMS_LECTURES)) {
        $db->rollBack();
        jsonResponse(['error' => 'Recordings are disabled for this course.'], 403);
    }

    $videoId = trim((string)$row['video_id']);
    if (isset($data['video_id']) && $data['video_id'] !== $videoId) {
        $db->rollBack();
        jsonResponse(['error' => 'The recording has changed. Reload the player.'], 409);
    }
    $ranges = json_decode($row['rec_watch_ranges'] ?? '[]', true) ?: [];
    $seconds = (float)$row['rec_watch_seconds'];
    $previousSeconds = $seconds;
    foreach ($samples as $sample) {
        if (!is_array($sample) || count($sample) !== 3 || !isset($sample[0], $sample[1], $sample[2])) continue;
        [$start, $end, $elapsed] = array_map('floatval', $sample);
        if ($start < 0 || $end > $duration + 0.1 || $end <= $start ||
            $elapsed <= 0 || $elapsed > 2.5 || $end - $start > $elapsed * 2.05 + 0.15) continue;
        $ranges[] = [round($start, 2), round(min($end, $duration), 2)];
        $seconds += $elapsed;
    }
    usort($ranges, fn($a, $b) => $a[0] <=> $b[0]);
    $merged = [];
    foreach ($ranges as [$start, $end]) {
        $last = count($merged) - 1;
        if ($end <= $start) continue;
        if ($last >= 0 && $start <= $merged[$last][1]) {
            $merged[$last][1] = max($end, $merged[$last][1]);
        } else {
            $merged[] = [$start, $end];
        }
    }
    $covered = array_sum(array_map(fn($range) => max(0, min($duration, $range[1]) - $range[0]), $merged));
    $percent = min(100, round(100 * $covered / $duration, 2));
    if ($seconds > $previousSeconds) {
        $stamp = $db->prepare('UPDATE lectures SET recording_duration_seconds = ?, recording_duration_video_hash = ?
            WHERE lecture_id = ? AND (recording_duration_seconds IS NULL OR NOT (recording_duration_video_hash <=> ?))');
        $videoHash = hash('sha256', $videoId);
        $stamp->execute([(int)round($duration), $videoHash, $row['lecture_id'], $videoHash]);
        $stmt = $db->prepare('UPDATE attendance SET rec_last_watched_second = ?, rec_watch_seconds = ?,
            rec_watch_ranges = ?, rec_watched_percent = ?, rec_is_completed = ? WHERE attendance_id = ?');
        $stmt->execute([(int)max(0, min($duration, (float)($data['position'] ?? 0))),
            round($seconds, 2), json_encode($merged), $percent, (int)($covered >= $duration * 0.95), $id]);
    }
    $db->commit();
} catch (Throwable $error) {
    if ($db->inTransaction()) $db->rollBack();
    error_log($error->getMessage());
    jsonResponse(['error' => 'Unable to save recording progress'], 500);
}
if ($seconds > $previousSeconds && ((int)($seconds / 60) !== (int)($previousSeconds / 60) || !empty($data['flush']))) {
    try { recordProgressSnapshot($db, (int)$user['user_id'], (int)$row['CourseID']); }
    catch (Throwable $error) { error_log($error->getMessage()); }
}
jsonResponse(['rec_watch_seconds' => round($seconds, 2), 'rec_watched_percent' => $percent], 200);
