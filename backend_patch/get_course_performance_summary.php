<?php

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";
require_once API_ROOT . "/utils/EbookSchedule.php";
require_once API_ROOT . "/utils/LmsFeatures.php";

$user = authenticate();
$achieversOnly = $user['role_name'] === 'STUDENT';
allowRole($user, ["ADMIN", "MONITOR", "STUDENT"]);

$courseId = isset($_GET['course_id']) ? (int)$_GET['course_id'] : 0;
if ($courseId <= 0) jsonResponse(["error" => "course_id is required"], 400);

$db = Database::connect();
$dateFrom = $_GET['date_from'] ?? '';
$dateTo = $_GET['date_to'] ?? '';
if ($achieversOnly) {
    requireStudentCourseAccess($db, (int)$user['user_id'], $courseId);
    $period = $_GET['period'] ?? 'all';
    $today = new DateTimeImmutable('today', new DateTimeZone('Asia/Kolkata'));
    if ($period === 'week') {
        $dateFrom = $today->modify('monday this week')->format('Y-m-d');
        $dateTo = $today->modify('sunday this week')->format('Y-m-d');
    } elseif ($period === 'month') {
        $dateFrom = $today->format('Y-m-01');
        $dateTo = $today->format('Y-m-t');
    } elseif ($period === 'all') {
        $dateFrom = $dateTo = '';
    } else {
        jsonResponse(['error' => 'Invalid award period.'], 422);
    }
}
if ($dateFrom !== '' || $dateTo !== '') {
    foreach ([$dateFrom, $dateTo] as $date) {
        if (!is_string($date) || !preg_match('/^\d{4}-\d{2}-\d{2}$/D', $date) ||
            !checkdate((int)substr($date, 5, 2), (int)substr($date, 8, 2), (int)substr($date, 0, 4))) {
            jsonResponse(['error' => 'Enter a valid start and end date.'], 422);
        }
    }
    if ($dateFrom > $dateTo) jsonResponse(['error' => 'Start date must be on or before end date.'], 422);
}
$dateFilter = static function (string $column) use ($db, $dateFrom, $dateTo): string {
    if ($dateFrom === '') return '';
    return " AND $column BETWEEN " . $db->quote($dateFrom) . " AND " . $db->quote($dateTo);
};
$lectureRange = $dateFilter('l.lecture_date');
$assignmentRange = $dateFilter('a.due_date');
$ebookRange = $dateFrom === '' ? '' :
    ' AND ce.reading_due_date >= ' . $db->quote($dateFrom) .
    ' AND COALESCE(ce.reading_start_date, ce.reading_due_date) <= ' . $db->quote($dateTo);
$today = (new DateTimeImmutable('today', new DateTimeZone('Asia/Kolkata')))->format('Y-m-d');
$ebookAsOf = $dateTo === '' ? $today : min($today, $dateTo);
$courseStmt = $db->prepare("SELECT c.CourseID, c.CourseTitle, c.CourseSubTitle, c.Fees,
    COALESCE(o.lms_features, 15) AS lms_features
    FROM Courses c LEFT JOIN course_offerings o ON o.course_type = c.CourseType WHERE c.CourseID = ?");
$courseStmt->execute([$courseId]);
$course = $courseStmt->fetch(PDO::FETCH_ASSOC);
if (!$course) jsonResponse(["error" => "Course not found"], 404);
$features = (int)$course['lms_features'];

if ($user['role_name'] === 'MONITOR') {
    $access = $db->prepare("SELECT 1 FROM enrollments WHERE CourseID = ? AND monitor_id = ? LIMIT 1");
    $access->execute([$courseId, $user['user_id']]);
    if (!$access->fetchColumn()) jsonResponse(["error" => "Access denied"], 403);
}

function scalarValue(PDO $db, string $sql, array $params) {
    $statement = $db->prepare($sql);
    $statement->execute($params);
    return $statement->fetchColumn();
}

$monitorSql = $user['role_name'] === 'MONITOR' ? " AND e.monitor_id = ?" : "";
$activeAccountSql = $achieversOnly ? ' AND u.is_active = 1' : '';
$enrollmentParams = $user['role_name'] === 'MONITOR' ? [$courseId, $user['user_id']] : [$courseId];

$totalStudents = (int)scalarValue($db, "SELECT COUNT(DISTINCT e.student_id) FROM enrollments e WHERE e.CourseID = ? AND e.is_active = 1$monitorSql", $enrollmentParams);
$totalFeesReceived = $user['role_name'] === 'ADMIN'
    ? (float)scalarValue($db, "SELECT COALESCE(SUM(CAST(Fees AS DECIMAL(15,2))), 0) FROM Registrations WHERE CourceID = ? AND Fees IS NOT NULL AND TRIM(CAST(Fees AS CHAR)) <> '' AND LOWER(TRIM(PaymentStatus)) IN ('paid', 'partially paid')", [$courseId])
    : null;
$totalPlannedLectures = (int)scalarValue($db, "SELECT COUNT(*) FROM lectures l WHERE CourseID = ?$lectureRange", [$courseId]);
$lecturesDone = (int)scalarValue($db, "SELECT COUNT(*) FROM lectures l WHERE CourseID = ? AND CONCAT(lecture_date, ' ', COALESCE(lecture_time, '00:00:00')) <= NOW()$lectureRange", [$courseId]);
$totalAssignments = (int)scalarValue($db, "SELECT COUNT(*) FROM assignments a INNER JOIN chapters c ON c.chapter_id = a.chapter_id WHERE c.CourseID = ? AND a.is_active = 1$assignmentRange", [$courseId]);
$totalEbooks = (int)scalarValue($db, "SELECT COUNT(*) FROM course_ebooks ce WHERE CourseID = ? AND is_active = 1$ebookRange", [$courseId]);
$totalRecordings = (int)scalarValue($db, "SELECT COUNT(*) FROM lectures l WHERE CourseID = ? AND video_id IS NOT NULL AND TRIM(video_id) <> ''$lectureRange", [$courseId]);

$studentSql = "
    SELECT e.enrollment_id, e.student_id, u.full_name student_name, u.email student_email,
           e.monitor_id, m.full_name monitor_name
    FROM enrollments e
    INNER JOIN users u ON u.user_id = e.student_id
    LEFT JOIN users m ON m.user_id = e.monitor_id
    WHERE e.CourseID = ? AND e.is_active = 1$monitorSql$activeAccountSql
    ORDER BY u.full_name
";
$studentsStmt = $db->prepare($studentSql);
$studentsStmt->execute($enrollmentParams);
$students = $studentsStmt->fetchAll(PDO::FETCH_ASSOC);

$attendanceMap = [];
$assignmentMap = [];
$ebookMap = [];
$recordingMap = [];
$studentIds = array_values(array_unique(array_map('intval', array_column($students, 'student_id'))));

if ($studentIds) {
    $studentMarks = implode(',', array_fill(0, count($studentIds), '?'));

    $attendanceStmt = $db->prepare("
        SELECT a.student_id, COUNT(DISTINCT a.lecture_id) attended_lectures
        FROM attendance a
        INNER JOIN lectures l ON l.lecture_id = a.lecture_id
        WHERE l.CourseID = ? AND a.student_id IN ($studentMarks)
          AND a.status = 'PRESENT'
          AND CONCAT(l.lecture_date, ' ', COALESCE(l.lecture_time, '00:00:00')) <= NOW()
          $lectureRange
        GROUP BY a.student_id
    ");
    $attendanceStmt->execute(array_merge([$courseId], $studentIds));
    foreach ($attendanceStmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $attendanceMap[(int)$row['student_id']] = (int)$row['attended_lectures'];
    }

    $recordingStmt = $db->prepare("
        SELECT a.student_id,
          COUNT(DISTINCT CASE WHEN COALESCE(a.rec_is_completed,0)=1 THEN a.lecture_id END) completed_recordings,
          SUM(LEAST(100, GREATEST(0, COALESCE(a.rec_watched_percent,0)))) watched_percent_total,
          SUM(a.rec_watch_seconds) AS rec_watch_seconds
        FROM attendance a
        INNER JOIN lectures l ON l.lecture_id=a.lecture_id
        WHERE l.CourseID=? AND l.video_id IS NOT NULL AND TRIM(l.video_id) <> ''
          AND a.student_id IN ($studentMarks)
          $lectureRange
        GROUP BY a.student_id
    ");
    $recordingStmt->execute(array_merge([$courseId], $studentIds));
    foreach ($recordingStmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $recordingMap[(int)$row['student_id']] = [
            'completed' => (int)$row['completed_recordings'],
            'rec_watch_seconds' => $row['rec_watch_seconds'],
            'percent_total' => (float)$row['watched_percent_total'],
        ];
    }

    $assignmentStmt = $db->prepare("
        SELECT s.student_id,
          COUNT(DISTINCT CASE WHEN a.is_active=1 AND s.status IN ('Submitted','APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES') THEN s.assignment_id END) completed_assignments,
          COUNT(DISTINCT CASE WHEN s.status IN ('APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES') THEN s.assignment_id END) reviewed_assignments
        FROM assignment_submissions s
        INNER JOIN assignments a ON a.assignment_id=s.assignment_id
        INNER JOIN chapters c ON c.chapter_id=a.chapter_id
        WHERE c.CourseID=? AND a.is_active=1 AND s.student_id IN ($studentMarks)$assignmentRange
        GROUP BY s.student_id
    ");
    $assignmentStmt->execute(array_merge([$courseId], $studentIds));
    foreach ($assignmentStmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $assignmentMap[(int)$row['student_id']] = [
            'completed' => (int)$row['completed_assignments'],
            'reviewed' => (int)$row['reviewed_assignments'],
        ];
    }

    $ebookStmt = $db->prepare("
        SELECT selected.student_id, ce.ebook_id, ce.reading_start_date, ce.reading_due_date,
               COALESCE(ep.watched_percent,0) actual, COALESCE(ep.is_completed,0) is_completed
        FROM (SELECT DISTINCT student_id FROM enrollments WHERE CourseID=? AND is_active=1 AND student_id IN ($studentMarks)) selected
        INNER JOIN course_ebooks ce ON ce.CourseID=? AND ce.is_active=1$ebookRange
        LEFT JOIN ebook_progress ep ON ep.ebook_id=ce.ebook_id AND ep.student_id=selected.student_id
        ORDER BY selected.student_id, ce.ebook_id
    ");
    $ebookStmt->execute(array_merge([$courseId], $studentIds, [$courseId]));
    foreach ($ebookStmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $ebookMap[(int)$row['student_id']][] = $row;
    }
}

$totalAttended = 0;
$totalAssignmentsCompleted = 0;
$totalEbooksCompleted = 0;
$ebookProgressTotal = 0;
$ebookExpectedTotal = 0;
$ebookScheduleScoreTotal = 0;

foreach ($students as &$student) {
    $studentId = (int)$student['student_id'];
    $attended = $attendanceMap[$studentId] ?? 0;
    $assignmentsCompleted = $assignmentMap[$studentId]['completed'] ?? 0;
    $reviewedAssignments = $assignmentMap[$studentId]['reviewed'] ?? 0;
    $completedRecordings = $recordingMap[$studentId]['completed'] ?? 0;
    $recordingProgress = $totalRecordings > 0 ? round(($recordingMap[$studentId]['percent_total'] ?? 0) / $totalRecordings, 1) : 0;
    $ebookScheduleRows = $ebookMap[$studentId] ?? [];
    $ebooksCompleted = count(array_filter($ebookScheduleRows, fn($book) => (int)$book['is_completed'] === 1));
    $actualTotal = 0; $expectedTotal = 0; $scoreTotal = 0;
    foreach ($ebookScheduleRows as $book) {
        $actual = (float)$book['actual'];
        $expected = ebookExpectedPercent($book['reading_start_date'], $book['reading_due_date'], $ebookAsOf);
        $actualTotal += $actual;
        $expectedTotal += $expected;
        $scoreTotal += ebookScheduleScore($actual, $expected);
    }
    $ebookProgress = $ebookScheduleRows ? round($actualTotal/count($ebookScheduleRows),1) : 0;
    $student['ebook_expected_progress'] = $ebookScheduleRows ? round($expectedTotal/count($ebookScheduleRows),1) : 0;
    $student['ebook_schedule_score'] = $ebookScheduleRows ? round($scoreTotal/count($ebookScheduleRows),1) : 100;
    $student['ebook_schedule_status'] = ebookScheduleStatus($ebookProgress,$student['ebook_expected_progress']);

    $attendancePercent = $lecturesDone > 0 ? round(($attended / $lecturesDone) * 100, 1) : 0;
    $assignmentPercent = $totalAssignments > 0 ? round(($assignmentsCompleted / $totalAssignments) * 100, 1) : 0;
    $overallProgress = lmsProgress($features, $attendancePercent, $recordingProgress, $assignmentPercent, $ebookProgress);

    $student['student_id'] = (int)$student['student_id'];
    $student['enrollment_id'] = (int)$student['enrollment_id'];
    $student['attended_lectures'] = $attended;
    $student['completed_assignments'] = $assignmentsCompleted;
    $student['reviewed_assignments'] = $reviewedAssignments;
    $student['completed_recordings'] = $completedRecordings;
    $student['rec_watch_seconds'] = $recordingMap[$studentId]['rec_watch_seconds'] ?? null;
    $student['recording_progress'] = $recordingProgress;
    $student['completed_ebooks'] = $ebooksCompleted;
    $student['attendance_percent'] = $attendancePercent;
    $student['assignment_percent'] = $assignmentPercent;
    $student['ebook_progress'] = $ebookProgress;
    $student['overall_progress'] = $overallProgress;

    $totalAttended += $attended;
    $totalAssignmentsCompleted += $assignmentsCompleted;
    $totalEbooksCompleted += $ebooksCompleted;
    $ebookProgressTotal += $ebookProgress;
    $ebookExpectedTotal += $student['ebook_expected_progress'];
    $ebookScheduleScoreTotal += $student['ebook_schedule_score'];
}
unset($student);

$studentCount = count($students);
$averageAttended = $studentCount ? round($totalAttended / $studentCount, 1) : 0;
$averageAssignmentsCompleted = $studentCount ? round($totalAssignmentsCompleted / $studentCount, 1) : 0;
$averageEbooksCompleted = $studentCount ? round($totalEbooksCompleted / $studentCount, 1) : 0;
$averageAttendancePercent = ($studentCount && $lecturesDone) ? round(($totalAttended / ($studentCount * $lecturesDone)) * 100, 1) : 0;
$averageAssignmentPercent = ($studentCount && $totalAssignments) ? round(($totalAssignmentsCompleted / ($studentCount * $totalAssignments)) * 100, 1) : 0;
$averageEbookPercent = $studentCount ? round($ebookProgressTotal / $studentCount, 1) : 0;
$averageEbookExpectedPercent = $studentCount ? round($ebookExpectedTotal / $studentCount, 1) : 0;
$averageEbookScheduleScore = $studentCount ? round($ebookScheduleScoreTotal / $studentCount, 1) : 100;
$averageRecordingPercent = $studentCount ? round(array_sum(array_column($students, 'recording_progress')) / $studentCount, 1) : 0;
$overallProgress = $studentCount ? round(array_sum(array_column($students, 'overall_progress')) / $studentCount, 1) : 0;

$ranked = $students;
usort($ranked, function ($a, $b) {
    if ($a['overall_progress'] == $b['overall_progress']) return strcasecmp($a['student_name'], $b['student_name']);
    return $b['overall_progress'] <=> $a['overall_progress'];
});
$topStudents = array_slice($ranked, 0, min(5, count($ranked)));
if ($achieversOnly) {
    $score = (float)($ranked[0]['overall_progress'] ?? 0);
    $winnerIds = [];
    if ($score > 0) {
        foreach ($ranked as $student) {
            if ((float)$student['overall_progress'] !== $score) break;
            $winnerIds[(int)$student['student_id']] = $student['student_name'];
        }
    }
    jsonResponse(['award' => [
        'score' => $score,
        'winner_count' => count($winnerIds),
        'winner_names' => array_values($winnerIds),
        'earned_by_you' => isset($winnerIds[(int)$user['user_id']]),
    ]], 200);
}
$lowStudents = array_slice(array_reverse($ranked), 0, min(5, count($ranked)));

$monitorMap = [];
foreach ($students as $student) {
    if (empty($student['monitor_id'])) continue;
    $monitorId = (int)$student['monitor_id'];
    if (!isset($monitorMap[$monitorId])) $monitorMap[$monitorId] = ['monitor_id'=>$monitorId,'monitor_name'=>$student['monitor_name'],'student_ids'=>[],'overall_total'=>0,'rows'=>0];
    $monitorMap[$monitorId]['student_ids'][(int)$student['student_id']] = true;
    $monitorMap[$monitorId]['overall_total'] += (float)$student['overall_progress'];
    $monitorMap[$monitorId]['rows']++;
}
$monitors = [];
foreach ($monitorMap as $monitor) {
    $monitors[] = ['monitor_id'=>$monitor['monitor_id'],'monitor_name'=>$monitor['monitor_name'],'student_count'=>count($monitor['student_ids']),'average_progress'=>$monitor['rows']?round($monitor['overall_total']/$monitor['rows'],1):0];
}
usort($monitors, fn($a,$b)=>strcasecmp($a['monitor_name'],$b['monitor_name']));

jsonResponse([
    "course" => $course,
    "summary" => [
        "total_students" => $totalStudents,
        "fees_received" => round($totalFeesReceived, 2),
        "total_planned_lectures" => $totalPlannedLectures,
        "lectures_done" => $lecturesDone,
        "average_attended_lectures" => $averageAttended,
        "average_attendance_percent" => $averageAttendancePercent,
        "total_assignments" => $totalAssignments,
        "average_completed_assignments" => $averageAssignmentsCompleted,
        "average_assignment_percent" => $averageAssignmentPercent,
        "total_recordings" => $totalRecordings,
        "total_ebooks" => $totalEbooks,
        "average_completed_ebooks" => $averageEbooksCompleted,
        "average_ebook_percent" => $averageEbookPercent,
        "ebook_expected_as_of" => $ebookAsOf,
        "average_ebook_expected_percent" => $averageEbookExpectedPercent,
        "average_ebook_schedule_score" => $averageEbookScheduleScore,
        "overall_progress" => $overallProgress,
        "average_recording_percent" => $averageRecordingPercent,
    ],
    "students" => $students,
    "top_students" => $topStudents,
    "low_students" => $lowStudents,
    "monitors" => $monitors,
], 200);

?>
