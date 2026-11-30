<?php
require_once __DIR__ . '/LmsFeatures.php';

function recordProgressSnapshot(PDO $db, int $studentId, int $courseId): void {
    require_once API_ROOT . "/utils/EbookSchedule.php";
    $recording = $db->prepare("
        SELECT COALESCE(AVG(COALESCE(a.rec_watched_percent, 0)), 0)
        FROM lectures l
        LEFT JOIN attendance a ON a.lecture_id = l.lecture_id AND a.student_id = ?
        WHERE l.CourseID = ? AND l.video_id IS NOT NULL AND l.video_id <> ''
    ");
    $recording->execute([$studentId, $courseId]);

    $ebook = $db->prepare("
        SELECT ce.reading_start_date, ce.reading_due_date, COALESCE(ep.watched_percent, 0) actual
        FROM course_ebooks ce
        LEFT JOIN ebook_progress ep ON ep.ebook_id = ce.ebook_id AND ep.student_id = ?
        WHERE ce.CourseID = ? AND ce.is_active = 1
    ");
    $ebook->execute([$studentId, $courseId]);

    $assignment = $db->prepare("
        SELECT COALESCE(100 * SUM(CASE WHEN s.status IN ('Submitted','APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES') THEN 1 ELSE 0 END) / NULLIF(COUNT(a.assignment_id), 0), 0)
        FROM assignments a
        INNER JOIN chapters c ON c.chapter_id = a.chapter_id
        LEFT JOIN assignment_submissions s ON s.assignment_id = a.assignment_id AND s.student_id = ?
        WHERE c.CourseID = ? AND a.is_active = 1
    ");
    $assignment->execute([$studentId, $courseId]);

    $attendance = $db->prepare("
        SELECT COALESCE(100 * COUNT(DISTINCT CASE WHEN a.status = 'PRESENT' THEN l.lecture_id END) / NULLIF(COUNT(DISTINCT l.lecture_id), 0), 0)
        FROM lectures l
        LEFT JOIN attendance a ON a.lecture_id = l.lecture_id AND a.student_id = ?
        WHERE l.CourseID = ? AND CONCAT(l.lecture_date, ' ', l.lecture_time) <= NOW()
    ");
    $attendance->execute([$studentId, $courseId]);

    $recordingProgress = round((float)$recording->fetchColumn(), 2);
    $ebookRows = $ebook->fetchAll(PDO::FETCH_ASSOC);
    $ebookScores = [];
    foreach ($ebookRows as $book) {
        $expected = ebookExpectedPercent($book['reading_start_date'], $book['reading_due_date']);
        $ebookScores[] = ebookScheduleScore((float)$book['actual'], $expected);
    }
    $ebookProgress = $ebookScores ? round(array_sum($ebookScores) / count($ebookScores), 2) : 100;
    $assignmentProgress = round((float)$assignment->fetchColumn(), 2);
    $attendanceProgress = round((float)$attendance->fetchColumn(), 2);
    $overallProgress = lmsProgress(lmsCourseFeatures($db, $courseId), $attendanceProgress, $recordingProgress, $assignmentProgress, $ebookProgress);

    $snapshot = $db->prepare("
        INSERT INTO student_progress_snapshots
            (student_id, CourseID, snapshot_date, recording_progress, ebook_progress, assignment_progress, attendance_progress, overall_progress)
        VALUES (?, ?, CURDATE(), ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            recording_progress = VALUES(recording_progress), ebook_progress = VALUES(ebook_progress),
            assignment_progress = VALUES(assignment_progress), attendance_progress = VALUES(attendance_progress),
            overall_progress = VALUES(overall_progress), updated_at = CURRENT_TIMESTAMP
    ");
    $snapshot->execute([$studentId, $courseId, $recordingProgress, $ebookProgress, $assignmentProgress, $attendanceProgress, $overallProgress]);
}

?>
