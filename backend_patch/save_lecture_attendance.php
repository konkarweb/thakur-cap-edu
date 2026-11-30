<?php
require_once API_ROOT . '/config/auth.php';
require_once API_ROOT . '/middlewares/RoleMiddleware.php';
require_once API_ROOT . '/utils/Response.php';
require_once API_ROOT . '/config/database.php';
require_once API_ROOT . '/utils/ProgressSnapshot.php';

$user = authenticate();
allowRole($user, ['ADMIN']);
$data = json_decode(file_get_contents('php://input'), true);
$lectureId = (int)($data['lecture_id'] ?? 0);
$studentId = (int)($data['student_id'] ?? 0);
$status = $data['status'] ?? null;
if ($lectureId <= 0 || $studentId <= 0 || !in_array($status, ['PRESENT', 'ABSENT', ''], true)) {
    jsonResponse(['error' => 'A lecture, student, and valid attendance status are required.'], 422);
}

$db = Database::connect();
$db->beginTransaction();
try {
    $lecture = $db->prepare('SELECT CourseID FROM lectures WHERE lecture_id = ? FOR UPDATE');
    $lecture->execute([$lectureId]);
    $courseId = $lecture->fetchColumn();
    $eligible = $db->prepare('SELECT 1 FROM enrollments e JOIN users u ON u.user_id = e.student_id
        WHERE e.CourseID = ? AND e.student_id = ? AND e.is_active = 1 AND u.is_active = 1 LIMIT 1');
    $eligible->execute([$courseId, $studentId]);
    if (!$courseId || !$eligible->fetchColumn()) {
        $db->rollBack();
        jsonResponse(['error' => 'The student must have an active enrollment in this lecture’s course.'], 404);
    }
    $existing = $db->prepare('SELECT attendance_id FROM attendance WHERE lecture_id = ? AND student_id = ? FOR UPDATE');
    $existing->execute([$lectureId, $studentId]);
    if ($existing->fetchColumn()) {
        $save = $db->prepare('UPDATE attendance SET status = ?, marked_by = ?, marked_on = NOW()
            WHERE lecture_id = ? AND student_id = ?');
        $save->execute([$status, $user['user_id'], $lectureId, $studentId]);
    } elseif ($status !== '') {
        $save = $db->prepare('INSERT INTO attendance (lecture_id, student_id, status, marked_by, marked_on,
            rec_last_watched_second, rec_watched_percent, rec_is_completed) VALUES (?, ?, ?, ?, NOW(), 0, 0, 0)');
        $save->execute([$lectureId, $studentId, $status, $user['user_id']]);
    }
    $db->commit();
} catch (Throwable $error) {
    if ($db->inTransaction()) $db->rollBack();
    error_log($error->getMessage());
    jsonResponse(['error' => 'Unable to save attendance.'], 500);
}

try { recordProgressSnapshot($db, $studentId, (int)$courseId); }
catch (Throwable $error) { error_log($error->getMessage()); }
jsonResponse(['attendance_status' => $status], 200);
