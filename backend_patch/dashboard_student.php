<?php

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";
require_once API_ROOT . "/utils/EbookSchedule.php";
require_once API_ROOT . "/utils/LmsFeatures.php";

$user = authenticate();
allowRole($user, ["ADMIN", "MONITOR", "STUDENT"]);

//print_r($user);
$studentId = (int)$user['user_id'];
$enrollmentId = isset($_GET['enrollment_id']) ? (int)$_GET['enrollment_id'] : 0;
$summaryOnly = ($_GET['summary_only'] ?? '') === '1' && in_array($user['role_name'], ['ADMIN', 'MONITOR'], true);

if (in_array($user['role_name'], ['ADMIN', 'MONITOR'], true) && !empty($_GET['student_id'])) {
    $studentId = (int)$_GET['student_id'];
}

if ($studentId <= 0) {
    jsonResponse(["error" => "A valid student_id is required"], 400);
}

$db = Database::connect();

if ($user['role_name'] === 'MONITOR' && $studentId !== (int)$user['user_id']) {
    $accessCheck = $db->prepare("
        SELECT 1 FROM enrollments
        WHERE student_id = ? AND monitor_id = ?
        LIMIT 1
    ");
    $accessCheck->execute([$studentId, $user['user_id']]);
    if (!$accessCheck->fetch()) {
        jsonResponse(["error" => "Access denied. Student is not assigned to this monitor."], 403);
    }
}

/**
 * Student Enrollments
 */
$enrollmentFilter = $enrollmentId > 0 ? " AND e.enrollment_id = ?" : "";
$stmt = $db->prepare("
    SELECT
        e.enrollment_id,
        e.CourseID,
        c.CourseTitle,
        c.CourseSubTitle,
        c.CourseType,
        c.CourseDate,
        c.Language, COALESCE(o.lms_features, 15) AS lms_features
    FROM enrollments e
    INNER JOIN Courses c
        ON c.CourseID = e.CourseID
    LEFT JOIN course_offerings o ON o.course_type = c.CourseType
    WHERE e.student_id = ? AND (? <> 'STUDENT' OR (e.is_active = 1 AND COALESCE(c.CourseStatus, '') <> '0'))$enrollmentFilter
    ORDER BY e.enrollment_id DESC
");

$enrollmentParams = [$studentId, $user['role_name']];
if ($enrollmentId > 0) $enrollmentParams[] = $enrollmentId;
$stmt->execute($enrollmentParams);

$enrollments = $stmt->fetchAll(PDO::FETCH_ASSOC);

$courses = [];

foreach ($enrollments as $course) {

    $courseId = (int)$course['CourseID'];
    $features = (int)$course['lms_features'];

    /**
     * Total Chapters
     */
    $stmt = $db->prepare("
        SELECT COUNT(*)
        FROM chapters
        WHERE CourseID = ?
    ");
    $stmt->execute([$courseId]);

    $totalChapters = (int)$stmt->fetchColumn();

    /**
     * Total Topics
     */
    $stmt = $db->prepare("
        SELECT COUNT(*)
        FROM topics t
        INNER JOIN chapters c
            ON c.chapter_id = t.chapter_id
        WHERE c.CourseID = ?
    ");

    $stmt->execute([$courseId]);

    $totalTopics = (int)$stmt->fetchColumn();

    /**
     * Total Lectures
     */
    $stmt = $db->prepare("
        SELECT COUNT(*)
        FROM lectures
        WHERE CourseID = ?
    ");

    $stmt->execute([$courseId]);

    $totalLectures = (int)$stmt->fetchColumn();

    /**
     * Recording Summary
     * - Uploaded recordings are lectures with a video
     * - Progress includes partially watched recordings
     */
    $stmt = $db->prepare("
        SELECT
            COUNT(DISTINCT CASE WHEN l.video_id IS NOT NULL AND l.video_id <> '' THEN l.lecture_id END) AS uploaded_recordings,
            COUNT(DISTINCT CASE WHEN l.video_id IS NOT NULL AND l.video_id <> '' AND COALESCE(a.rec_watched_percent, 0) > 0 THEN l.lecture_id END) AS started_recordings,
            COUNT(DISTINCT CASE WHEN l.video_id IS NOT NULL AND l.video_id <> '' AND a.rec_is_completed = 1 THEN l.lecture_id END) AS completed_recordings,
            COALESCE(AVG(CASE WHEN l.video_id IS NOT NULL AND l.video_id <> '' THEN COALESCE(a.rec_watched_percent, 0) END), 0) AS recording_progress_percent,
            SUM(CASE WHEN l.video_id IS NOT NULL AND l.video_id <> '' THEN a.rec_watch_seconds END) AS rec_watch_seconds
        FROM lectures l
        LEFT JOIN attendance a
            ON a.lecture_id = l.lecture_id
            AND a.student_id = ?
        WHERE l.CourseID = ?
    ");
    $stmt->execute([$studentId, $courseId]);
    $recordingSummary = $stmt->fetch(PDO::FETCH_ASSOC);
    $uploadedRecordings = (int)($recordingSummary['uploaded_recordings'] ?? 0);
    $startedRecordings = (int)($recordingSummary['started_recordings'] ?? 0);
    $completedLectures = (int)($recordingSummary['completed_recordings'] ?? 0);
    $recordingProgressPercent = round((float)($recordingSummary['recording_progress_percent'] ?? 0));

    /**
     * Attendance Summary
     */
    $stmt = $db->prepare("
        SELECT
            COUNT(DISTINCT l.lecture_id) AS lectures_done,
            COUNT(DISTINCT CASE WHEN a.status = 'PRESENT' THEN l.lecture_id END) AS attended_lectures
        FROM lectures l
        LEFT JOIN attendance a
            ON a.lecture_id = l.lecture_id
            AND a.student_id = ?
        WHERE l.CourseID = ?
        AND CONCAT(l.lecture_date, ' ', l.lecture_time) <= NOW()
    ");

    $stmt->execute([
        $studentId,
        $courseId
    ]);

    $attendance = $stmt->fetch(PDO::FETCH_ASSOC);

    $lecturesDone = (int)($attendance['lectures_done'] ?? 0);
    $attendedLectures = (int)($attendance['attended_lectures'] ?? 0);
    $attendancePercent = $lecturesDone > 0
        ? round(($attendedLectures / $lecturesDone) * 100)
        : 0;

    /**
     * Total Ebooks
     */
    $stmt = $db->prepare("
        SELECT COUNT(*)
        FROM course_ebooks
        WHERE CourseID = ?
    ");

    $stmt->execute([$courseId]);

    $totalEbooks = (int)$stmt->fetchColumn();

    /**
     * Completed Ebooks
     */
     
     /**
 * Total Assignments
 */
$stmt = $db->prepare("
    SELECT COUNT(*)
    FROM assignments a
    INNER JOIN chapters c
        ON c.chapter_id = a.chapter_id
    WHERE c.CourseID = ?
    AND a.is_active = 1
");

$stmt->execute([$courseId]);

$totalAssignments = (int)$stmt->fetchColumn();


/**
 * Submitted Assignments
 */
$stmt = $db->prepare("
    SELECT COUNT(*)
    FROM assignment_submissions s
    INNER JOIN assignments a
        ON a.assignment_id = s.assignment_id
          
    INNER JOIN chapters c
        ON c.chapter_id = a.chapter_id
    WHERE s.student_id = ?
    AND c.CourseID = ?
    AND s.status IN ('Submitted','APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES')
");


$stmt->execute([
    $studentId,
    $courseId
]);

$submittedAssignments = (int)$stmt->fetchColumn();

$stmt = $db->prepare("SELECT COUNT(*) FROM assignment_submissions s INNER JOIN assignments a ON a.assignment_id=s.assignment_id INNER JOIN chapters c ON c.chapter_id=a.chapter_id WHERE s.student_id=? AND c.CourseID=? AND s.status IN ('APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES')");
$stmt->execute([$studentId,$courseId]);
$reviewedAssignments = (int)$stmt->fetchColumn();

$pendingAssignments =
    max(
        0,
        $totalAssignments - $submittedAssignments
    );
    
    /**
 * Upcoming Assignment
 */
$stmt = $db->prepare("
    SELECT
        a.assignment_id,
        a.title,
        a.due_date
    FROM assignments a
    INNER JOIN chapters c
        ON c.chapter_id = a.chapter_id
    WHERE c.CourseID = ?
    AND a.is_active = 1
    AND a.due_date IS NOT NULL
    AND a.due_date >= CURDATE()
    ORDER BY a.due_date
    LIMIT 1
");

$stmt->execute([$courseId]);

$nextAssignment =
    $stmt->fetch(PDO::FETCH_ASSOC);
     
    $stmt = $db->prepare("
        SELECT
            COUNT(CASE WHEN ep.is_completed = 1 THEN 1 END) AS completed_ebooks,
            COUNT(CASE WHEN COALESCE(ep.watched_percent, 0) > 0 AND ep.is_completed <> 1 THEN 1 END) AS ongoing_ebooks,
            COALESCE(AVG(COALESCE(ep.watched_percent, 0)), 0) AS ebook_progress_percent
        FROM course_ebooks ce
        LEFT JOIN ebook_progress ep
            ON ep.ebook_id = ce.ebook_id
            AND ep.student_id = ?
        WHERE ce.CourseID = ?
    ");

    $stmt->execute([
        $studentId,
        $courseId
    ]);

    $ebookSummary = $stmt->fetch(PDO::FETCH_ASSOC);
    $completedEbooks = (int)($ebookSummary['completed_ebooks'] ?? 0);
    $ongoingEbooks = (int)($ebookSummary['ongoing_ebooks'] ?? 0);
    $ebookProgressPercent = round((float)($ebookSummary['ebook_progress_percent'] ?? 0));

    $stmt = $db->prepare("
        SELECT
            ce.ebook_id,
            ce.book_name,
            ce.reading_start_date,
            ce.reading_due_date,
            ROUND(COALESCE(ep.watched_percent, 0), 1) AS progress_percent,
            COALESCE(ep.is_completed, 0) AS is_completed
        FROM course_ebooks ce
        LEFT JOIN ebook_progress ep
            ON ep.ebook_id = ce.ebook_id
            AND ep.student_id = ?
        WHERE ce.CourseID = ?
        AND ce.is_active = 1
        ORDER BY ce.ebook_order, ce.ebook_id
    ");
    $stmt->execute([$studentId, $courseId]);
    $ebookDetails = $stmt->fetchAll(PDO::FETCH_ASSOC);
    $expectedTotal = 0;
    $scheduleScoreTotal = 0;
    foreach ($ebookDetails as &$ebookDetail) {
        $actual = (float)$ebookDetail['progress_percent'];
        $expected = ebookExpectedPercent($ebookDetail['reading_start_date'], $ebookDetail['reading_due_date']);
        $ebookDetail['expected_percent'] = $expected;
        $ebookDetail['schedule_score'] = ebookScheduleScore($actual, $expected);
        $ebookDetail['schedule_status'] = ebookScheduleStatus($actual, $expected);
        $expectedTotal += $expected;
        $scheduleScoreTotal += $ebookDetail['schedule_score'];
    }
    unset($ebookDetail);
    $ebookExpectedPercent = count($ebookDetails) ? round($expectedTotal / count($ebookDetails), 1) : 0;
    $ebookScheduleScore = count($ebookDetails) ? round($scheduleScoreTotal / count($ebookDetails), 1) : 100;

    /**
     * Upcoming Lecture
     */
    $stmt = $db->prepare("
        SELECT
            lecture_id,
            lecture_title,
            lecture_date,
            lecture_time
        FROM lectures
        WHERE CourseID = ?
        AND CONCAT(
            lecture_date,
            ' ',
            lecture_time
        ) >= NOW()
        ORDER BY lecture_date,
                 lecture_time
        LIMIT 1
    ");

    $stmt->execute([$courseId]);

    $nextLecture =
        $stmt->fetch(PDO::FETCH_ASSOC);

    /**
     * Continue Learning
     */
    $stmt = $db->prepare("
        SELECT
            l.lecture_id,
            l.lecture_title,
            a.rec_watched_percent, a.rec_watch_seconds
        FROM attendance a
        INNER JOIN lectures l
            ON l.lecture_id = a.lecture_id
        WHERE a.student_id = ?
        AND l.CourseID = ?
        ORDER BY a.marked_on DESC
        LIMIT 1
    ");

    $stmt->execute([
        $studentId,
        $courseId
    ]);

    $continueLearning =
        $stmt->fetch(PDO::FETCH_ASSOC);

    /**
     * Progress
     */
$lectureProgress = $recordingProgressPercent;

$ebookProgress = $ebookProgressPercent;

$assignmentProgress =
    $totalAssignments > 0
        ? (($submittedAssignments / $totalAssignments) * 100)
        : 0;

$overallProgress = lmsProgress($features, $attendancePercent, $lectureProgress, $assignmentProgress, $ebookProgress);

    /**
     * Anonymous course comparison.
     * Only aggregated/high/low metrics are returned; no peer identity is exposed.
     */
    $anonymousBenchmark = null;
    if (!$summaryOnly) {
    $benchmarkStmt = $db->prepare("
        SELECT DISTINCT e.student_id,
            (SELECT COALESCE(AVG(CASE WHEN l1.video_id IS NOT NULL AND l1.video_id <> '' THEN COALESCE(at1.rec_watched_percent, 0) END), 0)
             FROM lectures l1 LEFT JOIN attendance at1 ON at1.lecture_id = l1.lecture_id AND at1.student_id = e.student_id
             WHERE l1.CourseID = e.CourseID) recording_progress,
            (SELECT COALESCE(100 * COUNT(DISTINCT CASE WHEN at2.status = 'PRESENT' THEN l2.lecture_id END) / NULLIF(COUNT(DISTINCT l2.lecture_id), 0), 0)
             FROM lectures l2 LEFT JOIN attendance at2 ON at2.lecture_id = l2.lecture_id AND at2.student_id = e.student_id
             WHERE l2.CourseID = e.CourseID AND CONCAT(l2.lecture_date, ' ', COALESCE(l2.lecture_time, '00:00:00')) <= NOW()) attendance_progress,
            (SELECT COALESCE(100 * COUNT(DISTINCT CASE WHEN s.status = 'Submitted' THEN a.assignment_id END) / NULLIF(COUNT(DISTINCT a.assignment_id), 0), 0)
             FROM assignments a INNER JOIN chapters ch ON ch.chapter_id = a.chapter_id
             LEFT JOIN assignment_submissions s ON s.assignment_id = a.assignment_id AND s.student_id = e.student_id
             WHERE ch.CourseID = e.CourseID AND a.is_active = 1) assignment_progress,
            (SELECT COALESCE(AVG(COALESCE(ep.watched_percent, 0)), 0)
             FROM course_ebooks ce LEFT JOIN ebook_progress ep ON ep.ebook_id = ce.ebook_id AND ep.student_id = e.student_id
             WHERE ce.CourseID = e.CourseID AND ce.is_active = 1) ebook_progress
        FROM enrollments e
        WHERE e.CourseID = ? AND e.is_active = 1
    ");
    $benchmarkStmt->execute([$courseId]);
    $peerMetrics = [];
    foreach ($benchmarkStmt->fetchAll(PDO::FETCH_ASSOC) as $peer) {
        $metrics = [
            'recording' => round((float)$peer['recording_progress'], 1),
            'attendance' => round((float)$peer['attendance_progress'], 1),
            'assignments' => round((float)$peer['assignment_progress'], 1),
            'ebooks' => round((float)$peer['ebook_progress'], 1),
        ];
        $metrics['overall'] = lmsProgressForMetrics($features, $metrics);
        $peerMetrics[] = $metrics;
    }

    $emptyBenchmark = ['recording' => 0, 'attendance' => 0, 'assignments' => 0, 'ebooks' => 0, 'overall' => 0];
    $courseAverage = $emptyBenchmark;
    if (count($peerMetrics) > 0) {
        foreach (array_keys($courseAverage) as $metric) {
            $courseAverage[$metric] = round(array_sum(array_column($peerMetrics, $metric)) / count($peerMetrics), 1);
        }
        usort($peerMetrics, fn($a, $b) => $b['overall'] <=> $a['overall']);
    }
    $anonymousBenchmark = [
        'student_count' => count($peerMetrics),
        'course_average' => $courseAverage,
        'high_performance' => $peerMetrics[0] ?? $emptyBenchmark,
        'low_performance' => count($peerMetrics) ? $peerMetrics[count($peerMetrics) - 1] : $emptyBenchmark,
        'your_progress' => [
            'recording' => round($recordingProgressPercent, 1),
            'attendance' => round($attendancePercent, 1),
            'assignments' => round($assignmentProgress, 1),
            'ebooks' => round($ebookProgressPercent, 1),
            'overall' => $overallProgress,
        ],
    ];

    }

    $courses[] = [
        'lms_features' => $features,

        "enrollment_id" =>
            (int)$course['enrollment_id'],

        "course_id" =>
            $courseId,

        "course_title" =>
            $course['CourseTitle'],

        "course_subtitle" =>
            $course['CourseSubTitle'],

        "course_type" =>
            $course['CourseType'],

        "course_date" =>
            $course['CourseDate'],

        "language" =>
            $course['Language'],

        "total_chapters" =>
            $totalChapters,

        "total_topics" =>
            $totalTopics,

        "total_lectures" =>
            $totalLectures,

        "completed_lectures" =>
            $completedLectures,

        "uploaded_recordings" =>
            $uploadedRecordings,

        "started_recordings" =>
            $startedRecordings,

        "rec_watch_seconds" => $recordingSummary['rec_watch_seconds'] ?? null,
        "recording_progress_percent" =>
            $recordingProgressPercent,

        "lectures_done" =>
            $lecturesDone,

        "attended_lectures" =>
            $attendedLectures,

        "total_ebooks" =>
            $totalEbooks,

        "completed_ebooks" =>
            $completedEbooks,

        "ongoing_ebooks" =>
            $ongoingEbooks,

        "ebook_progress_percent" =>
            $ebookProgressPercent,

        "ebook_expected_percent" =>
            $ebookExpectedPercent,

        "ebook_schedule_score" =>
            $ebookScheduleScore,

        "ebook_details" =>
            $ebookDetails,

        "attendance_percent" =>
            $attendancePercent,

        "overall_progress" =>
            $overallProgress,

        "anonymous_benchmark" =>
            $anonymousBenchmark,

        "continue_learning" =>
            $continueLearning,

        "next_lecture" =>
            $nextLecture,
            
        "total_assignments" =>
        $totalAssignments,

        "submitted_assignments" =>
            $submittedAssignments,

        "reviewed_assignments" =>
            $reviewedAssignments,
        
        "pending_assignments" =>
            $pendingAssignments,
        
        "next_assignment" =>
            $nextAssignment,
    ];
    $courseIndex = count($courses) - 1;
    $metricGroups = [
        LMS_CHAPTERS => ['total_chapters', 'total_topics'],
        LMS_LECTURES => ['total_lectures', 'completed_lectures', 'uploaded_recordings', 'started_recordings',
            'recording_progress_percent', 'lectures_done', 'attended_lectures', 'attendance_percent'],
        LMS_ASSIGNMENTS => ['total_assignments', 'submitted_assignments', 'reviewed_assignments', 'pending_assignments'],
        LMS_EBOOKS => ['total_ebooks', 'completed_ebooks', 'ongoing_ebooks', 'ebook_progress_percent',
            'ebook_expected_percent', 'ebook_schedule_score'],
    ];
    foreach ($metricGroups as $feature => $keys) {
        if (!($features & $feature)) foreach ($keys as $key) $courses[$courseIndex][$key] = 0;
    }
    if (!($features & LMS_EBOOKS)) $courses[$courseIndex]['ebook_details'] = [];
    if (!($features & LMS_ASSIGNMENTS)) $courses[$courseIndex]['next_assignment'] = null;
    if (!($features & LMS_LECTURES)) {
        foreach (['next_lecture', 'continue_learning', 'rec_watch_seconds'] as $key) $courses[$courseIndex][$key] = null;
    }
}

jsonResponse([
    "student_id" => $studentId,
    "total_courses" => count($courses),
    "courses" => $courses
], 200);

?>
