<?php
require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
allowRole($user, ['ADMIN']);
$courseId = (int)($_GET['course_id'] ?? 0);
if ($courseId <= 0) jsonResponse(['error'=>'Course is required'], 400);
$db = Database::connect();

$courseStmt = $db->prepare('SELECT CourseID,CourseTitle,CourseType FROM Courses WHERE CourseID=? LIMIT 1');
$courseStmt->execute([$courseId]);
$course = $courseStmt->fetch(PDO::FETCH_ASSOC);
if (!$course) jsonResponse(['error'=>'Course not found'], 404);

$assignmentStmt = $db->prepare("SELECT a.assignment_id,a.title AS assignment_title,a.due_date,ch.chapter_id,ch.chapter_title,
 COUNT(DISTINCT s.submission_id) expected_submissions,
 SUM(CASE WHEN s.status IN ('Submitted','APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES') THEN 1 ELSE 0 END) submitted,
 SUM(CASE WHEN s.status IN ('APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES') THEN 1 ELSE 0 END) checked,
 SUM(CASE WHEN s.status='Submitted' THEN 1 ELSE 0 END) awaiting_review
 FROM assignments a
 JOIN chapters ch ON ch.chapter_id=a.chapter_id
 LEFT JOIN assignment_submissions s ON s.assignment_id=a.assignment_id
 WHERE ch.CourseID=? AND a.is_active=1
 GROUP BY a.assignment_id,a.title,a.due_date,ch.chapter_id,ch.chapter_title
 ORDER BY ch.chapter_order,a.due_date,a.assignment_id");
$assignmentStmt->execute([$courseId]);
$assignments = $assignmentStmt->fetchAll(PDO::FETCH_ASSOC);

$studentStmt = $db->prepare("SELECT s.submission_id,s.assignment_id,s.student_id,s.status,s.submitted_on,s.last_updated,
 (SELECT COUNT(*) FROM assignment_submission_items i
  WHERE i.submission_id=s.submission_id AND i.user_id=s.student_id) AS submitted_answer_count,
 u.full_name student_name,u.email student_email,e.enrollment_id,e.is_active enrollment_active
 FROM assignment_submissions s
 JOIN assignments a ON a.assignment_id=s.assignment_id
 JOIN chapters ch ON ch.chapter_id=a.chapter_id
 JOIN users u ON u.user_id=s.student_id
 LEFT JOIN enrollments e ON e.student_id=s.student_id AND e.CourseID=ch.CourseID
 WHERE ch.CourseID=? AND a.is_active=1
 ORDER BY u.full_name,u.email");
$studentStmt->execute([$courseId]);
$studentsByAssignment = [];
foreach ($studentStmt->fetchAll(PDO::FETCH_ASSOC) as $row) $studentsByAssignment[$row['assignment_id']][] = $row;

$summary = ['total_assignments'=>count($assignments),'expected_submissions'=>0,'submitted'=>0,'checked'=>0,'awaiting_review'=>0];
foreach ($assignments as &$assignment) {
    foreach (['expected_submissions','submitted','checked','awaiting_review'] as $key) { $assignment[$key]=(int)$assignment[$key]; $summary[$key]+=$assignment[$key]; }
    $assignment['students']=$studentsByAssignment[$assignment['assignment_id']] ?? [];
    $assignment['submission_rate']=$assignment['expected_submissions'] ? round($assignment['submitted']/$assignment['expected_submissions']*100,1) : 0;
    $assignment['check_rate']=$assignment['submitted'] ? round($assignment['checked']/$assignment['submitted']*100,1) : 0;
} unset($assignment);
$summary['submission_rate']=$summary['expected_submissions'] ? round($summary['submitted']/$summary['expected_submissions']*100,1) : 0;
$summary['check_rate']=$summary['submitted'] ? round($summary['checked']/$summary['submitted']*100,1) : 0;
jsonResponse(['course'=>$course,'summary'=>$summary,'data'=>$assignments], 200);
