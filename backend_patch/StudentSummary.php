<?php
require_once API_ROOT . '/utils/LmsFeatures.php';

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
allowRole($user, ["ADMIN", "MONITOR", "STUDENT"]);

//print_r($user);
$studentId = (int)$_GET['student_id'];

$db = Database::connect();

/**
 * Student Enrollments
 */
$stmt = $db->prepare("
    SELECT
        e.enrollment_id,
        e.CourseID,
        c.CourseTitle,
        c.CourseSubTitle,
        c.CourseType,
        c.CourseDate,
        c.Language
    FROM enrollments e
    INNER JOIN Courses c
        ON c.CourseID = e.CourseID
    WHERE e.student_id = ?
    ORDER BY e.enrollment_id DESC
");

$stmt->execute([$studentId]);

$enrollments = $stmt->fetchAll(PDO::FETCH_ASSOC);

$courses = [];

foreach ($enrollments as $course) {

    $courseId = (int)$course['CourseID'];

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
     * Completed Lectures
     */
    $stmt = $db->prepare("
        SELECT COUNT(*)
        FROM attendance a
        INNER JOIN lectures l
            ON l.lecture_id = a.lecture_id
        WHERE a.student_id = ?
        AND l.CourseID = ?
        AND a.rec_is_completed = 1
    ");

    $stmt->execute([
        $studentId,
        $courseId
    ]);

    $completedLectures = (int)$stmt->fetchColumn();

    /**
     * Attendance Summary
     */
    $stmt = $db->prepare("
        SELECT
            SUM(
                CASE
                    WHEN a.status='PRESENT'
                    THEN 1
                    ELSE 0
                END
            ) present_count,

            SUM(
                CASE
                    WHEN a.status='ABSENT'
                    THEN 1
                    ELSE 0
                END
            ) absent_count

        FROM attendance a
        INNER JOIN lectures l
            ON l.lecture_id = a.lecture_id
        WHERE a.student_id = ?
        AND l.CourseID = ?
    ");

    $stmt->execute([
        $studentId,
        $courseId
    ]);

    $attendance = $stmt->fetch(PDO::FETCH_ASSOC);

    $presentCount =
        (int)($attendance['present_count'] ?? 0);

    $absentCount =
        (int)($attendance['absent_count'] ?? 0);

    $attendancePercent =
        ($presentCount + $absentCount) > 0
            ? round(
                ($presentCount /
                ($presentCount + $absentCount))
                * 100
            )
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
    AND s.status = 'Submitted'
");


$stmt->execute([
    $studentId,
    $courseId
]);

$submittedAssignments = (int)$stmt->fetchColumn();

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
        SELECT COUNT(*)
        FROM ebook_progress ep
        INNER JOIN course_ebooks ce
            ON ce.ebook_id = ep.ebook_id
        WHERE ep.student_id = ?
        AND ce.CourseID = ?
        AND ep.is_completed = 1
    ");

    $stmt->execute([
        $studentId,
        $courseId
    ]);

    $completedEbooks = (int)$stmt->fetchColumn();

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
            a.rec_watched_percent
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
   $recordingStmt = $db->prepare("SELECT COALESCE(AVG(COALESCE(a.rec_watched_percent, 0)), 0)
       FROM lectures l LEFT JOIN attendance a ON a.lecture_id = l.lecture_id AND a.student_id = ?
       WHERE l.CourseID = ? AND TRIM(COALESCE(l.video_id, '')) <> ''");
   $recordingStmt->execute([$studentId, $courseId]);
   $lectureProgress = (float)$recordingStmt->fetchColumn();

$ebookProgress =
    $totalEbooks > 0
        ? (($completedEbooks / $totalEbooks) * 100)
        : 0;

$assignmentProgress =
    $totalAssignments > 0
        ? (($submittedAssignments / $totalAssignments) * 100)
        : 0;

$overallProgress = lmsProgress(lmsCourseFeatures($db, $courseId), $attendancePercent, $lectureProgress, $assignmentProgress, $ebookProgress);

    $courses[] = [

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

        "total_ebooks" =>
            $totalEbooks,

        "completed_ebooks" =>
            $completedEbooks,

        "attendance_percent" =>
            $attendancePercent,

        "overall_progress" =>
            $overallProgress,

        "continue_learning" =>
            $continueLearning,

        "next_lecture" =>
            $nextLecture,
            
        "total_assignments" =>
        $totalAssignments,

        "submitted_assignments" =>
            $submittedAssignments,
        
        "pending_assignments" =>
            $pendingAssignments,
        
        "next_assignment" =>
            $nextAssignment,
    ];
}

jsonResponse([
    "student_id" => $studentId,
    "total_courses" => count($courses),
    "courses" => $courses
], 200);

?>
