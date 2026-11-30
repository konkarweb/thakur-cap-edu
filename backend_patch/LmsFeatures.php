<?php
const LMS_CHAPTERS = 1;
const LMS_ASSIGNMENTS = 2;
const LMS_LECTURES = 4;
const LMS_EBOOKS = 8;
const LMS_ALL = 15;

function lmsProgress(int $features, float $attendance, float $recordings, float $assignments, float $ebooks): float {
    $scores = [];
    if ($features & LMS_LECTURES) { $scores[] = $attendance; $scores[] = $recordings; }
    if ($features & LMS_ASSIGNMENTS) $scores[] = $assignments;
    if ($features & LMS_EBOOKS) $scores[] = $ebooks;
    return $scores ? round(array_sum($scores) / count($scores), 1) : 0;
}

function lmsProgressForMetrics(int $features, array $metrics): float {
    return lmsProgress($features, $metrics['attendance'], $metrics['recording'], $metrics['assignments'], $metrics['ebooks']);
}

function lmsCourseFeatures(PDO $db, int $courseId): int {
    $stmt = $db->prepare('SELECT COALESCE(o.lms_features, 15) FROM Courses c
        LEFT JOIN course_offerings o ON o.course_type = c.CourseType WHERE c.CourseID = ?');
    $stmt->execute([$courseId]);
    return (int)($stmt->fetchColumn() ?: 0);
}

function requireLmsFeature(PDO $db, int $courseId, int $feature): void {
    if (!(lmsCourseFeatures($db, $courseId) & $feature)) {
        jsonResponse(['error' => 'This learning feature is disabled for the course.'], 403);
    }
}

function studentCanAccessCourse(PDO $db, int $studentId, int $courseId): bool {
    $stmt = $db->prepare("SELECT 1 FROM enrollments e JOIN Courses c ON c.CourseID = e.CourseID
        JOIN users u ON u.user_id = e.student_id
        WHERE e.student_id = ? AND e.CourseID = ? AND e.is_active = 1 AND u.is_active = 1
        AND COALESCE(c.CourseStatus, '') <> '0' LIMIT 1");
    $stmt->execute([$studentId, $courseId]);
    return (bool)$stmt->fetchColumn();
}

function requireStudentCourseAccess(PDO $db, int $studentId, int $courseId): void {
    if (!studentCanAccessCourse($db, $studentId, $courseId)) {
        jsonResponse(['error' => 'This course is no longer available in your portal.'], 403);
    }
}

function lmsSnapshotScoreSql(string $mask): string {
    $lectures = "(($mask & 4) <> 0)";
    $assignments = "(($mask & 2) <> 0)";
    $ebooks = "(($mask & 8) <> 0)";
    return "COALESCE(($lectures * (COALESCE(attendance_progress,0) + COALESCE(recording_progress,0)) +
        $assignments * COALESCE(assignment_progress,0) + $ebooks * COALESCE(ebook_progress,0)) /
        NULLIF(2 * $lectures + $assignments + $ebooks, 0), 0)";
}
