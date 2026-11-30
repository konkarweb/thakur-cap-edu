<?php
require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
allowRole($user, ["ADMIN"]);
$db = Database::connect();

$courseType = trim($_GET['course_type'] ?? '');

$courseId = (int)($_GET['course_id'] ?? 0);

$where=[];$params=[];
if($courseType!==''){ $where[]="c.CourseType=?"; $params[]=$courseType; }
if($courseId>0){ $where[]="c.CourseID=?"; $params[]=$courseId; }
$w = count($where) ? " WHERE ".implode(" AND ",$where) : "";

$stmt=$db->query("SELECT course_type AS CourseType FROM course_offerings ORDER BY course_type");
$course_types=$stmt->fetchAll(PDO::FETCH_ASSOC);

$sql="SELECT CourseID,CourseTitle,CourseType FROM Courses";
$p=[];
if($courseType!==''){ $sql.=" WHERE CourseType=?"; $p[]=$courseType; }
$sql.=" ORDER BY CourseTitle";
$stmt=$db->prepare($sql); $stmt->execute($p);
$courses=$stmt->fetchAll(PDO::FETCH_ASSOC);

function one($db,$sql,$params){$s=$db->prepare($sql);$s->execute($params);return (int)$s->fetchColumn();}

$total_students=one($db,"SELECT COUNT(DISTINCT e.student_id) FROM enrollments e INNER JOIN Courses c ON c.CourseID=e.CourseID $w",$params);
$total_courses=one($db,"SELECT COUNT(*) FROM Courses c $w",$params);
$total_enrollments=one($db,"SELECT COUNT(*) FROM enrollments e INNER JOIN Courses c ON c.CourseID=e.CourseID $w",$params);
$total_lectures=one($db,"SELECT COUNT(*) FROM lectures l INNER JOIN Courses c ON c.CourseID=l.CourseID $w",$params);
$total_ebooks=one($db,"SELECT COUNT(*) FROM course_ebooks ce INNER JOIN Courses c ON c.CourseID=ce.CourseID $w",$params);
$feeConditions = $where;
$feeConditions[] = "r.Fees IS NOT NULL";
$feeConditions[] = "TRIM(CAST(r.Fees AS CHAR)) <> ''";
$feeConditions[] = "LOWER(TRIM(r.PaymentStatus)) IN ('paid', 'partially paid')";
$feeWhere = " WHERE " . implode(" AND ", $feeConditions);
$feeStmt = $db->prepare("SELECT COALESCE(SUM(CAST(r.Fees AS DECIMAL(15,2))), 0) FROM Registrations r INNER JOIN Courses c ON c.CourseID=r.CourceID $feeWhere");
$feeStmt->execute($params);
$total_fees = round((float)$feeStmt->fetchColumn(), 2);

$wa=$w ?: " WHERE 1=1 ";
$total_assignments=one($db,"SELECT COUNT(*) FROM assignments a INNER JOIN chapters ch ON ch.chapter_id=a.chapter_id INNER JOIN Courses c ON c.CourseID=ch.CourseID $wa AND a.is_active=1",$params);
$submitted_assignments=one($db,"SELECT COUNT(*) FROM assignment_submissions s INNER JOIN assignments a ON a.assignment_id=s.assignment_id INNER JOIN chapters ch ON ch.chapter_id=a.chapter_id INNER JOIN Courses c ON c.CourseID=ch.CourseID $wa AND s.status IN ('Submitted','APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES')",$params);
$reviewed_assignments=one($db,"SELECT COUNT(*) FROM assignment_submissions s INNER JOIN assignments a ON a.assignment_id=s.assignment_id INNER JOIN chapters ch ON ch.chapter_id=a.chapter_id INNER JOIN Courses c ON c.CourseID=ch.CourseID $wa AND s.status IN ('APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES')",$params);
$pending_assignments=one($db,"SELECT COUNT(*) FROM assignment_submissions s INNER JOIN assignments a ON a.assignment_id=s.assignment_id INNER JOIN chapters ch ON ch.chapter_id=a.chapter_id INNER JOIN Courses c ON c.CourseID=ch.CourseID $wa AND s.status='New'",$params);

jsonResponse([
"course_types"=>$course_types,
"courses"=>$courses,
"summary"=>compact('total_students','total_courses','total_enrollments','total_lectures','total_ebooks','total_assignments','submitted_assignments','reviewed_assignments','pending_assignments', 'total_fees')
],200);
