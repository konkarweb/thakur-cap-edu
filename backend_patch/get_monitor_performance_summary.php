<?php
require_once API_ROOT . '/utils/LmsFeatures.php';
require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user=authenticate();allowRole($user,["ADMIN"]);$monitorId=(int)($_GET['monitor_id']??0);if($monitorId<=0)jsonResponse(['error'=>'monitor_id is required'],400);$db=Database::connect();
$check=$db->prepare("SELECT u.full_name FROM users u JOIN roles r ON r.role_id=u.role_id WHERE u.user_id=? AND r.role_name='MONITOR'");$check->execute([$monitorId]);$monitorName=$check->fetchColumn();if(!$monitorName)jsonResponse(['error'=>'Monitor not found'],404);

$sql="SELECT e.student_id,u.full_name student_name,u.email student_email,e.CourseID,c.CourseTitle,e.monitor_id, COALESCE(o.lms_features,15) AS lms_features,
 (SELECT COALESCE(AVG(COALESCE(a.rec_watched_percent,0)),0)
  FROM lectures l LEFT JOIN attendance a ON a.lecture_id=l.lecture_id AND a.student_id=e.student_id
  WHERE l.CourseID=e.CourseID AND TRIM(COALESCE(l.video_id,'')) <> '') recording,
 (SELECT COALESCE(100*COUNT(DISTINCT CASE WHEN a.status='PRESENT' THEN l.lecture_id END)/NULLIF(COUNT(DISTINCT l.lecture_id),0),0) FROM lectures l LEFT JOIN attendance a ON a.lecture_id=l.lecture_id AND a.student_id=e.student_id WHERE l.CourseID=e.CourseID AND CONCAT(l.lecture_date,' ',COALESCE(l.lecture_time,'00:00:00'))<=NOW()) attendance,
 (SELECT COALESCE(100*COUNT(DISTINCT CASE WHEN s.status IN ('Submitted','APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES') THEN a2.assignment_id END)/NULLIF(COUNT(DISTINCT a2.assignment_id),0),0) FROM assignments a2 JOIN chapters ch ON ch.chapter_id=a2.chapter_id LEFT JOIN assignment_submissions s ON s.assignment_id=a2.assignment_id AND s.student_id=e.student_id WHERE ch.CourseID=e.CourseID AND a2.is_active=1) assignments,
 (SELECT COALESCE(AVG(COALESCE(ep.watched_percent,0)),0) FROM course_ebooks ce LEFT JOIN ebook_progress ep ON ep.ebook_id=ce.ebook_id AND ep.student_id=e.student_id WHERE ce.CourseID=e.CourseID AND ce.is_active=1) ebooks
 FROM enrollments e JOIN users u ON u.user_id=e.student_id JOIN Courses c ON c.CourseID=e.CourseID LEFT JOIN course_offerings o ON o.course_type=c.CourseType
 WHERE e.is_active=1 AND e.CourseID IN (SELECT DISTINCT CourseID FROM enrollments WHERE monitor_id=? AND is_active=1)";
$stmt=$db->prepare($sql);$stmt->execute([$monitorId]);$rows=$stmt->fetchAll(PDO::FETCH_ASSOC);
function metrics($rows) {
    $keys = ['attendance', 'recording', 'assignments', 'ebooks'];
    $out = array_fill_keys($keys, 0);
    foreach ($keys as $key) {
        if ($rows) $out[$key] = array_sum(array_column($rows, $key)) / count($rows);
    }
    $out['overall'] = $rows ? array_sum(array_map(fn($row) => lmsProgressForMetrics((int)$row['lms_features'], $row), $rows)) / count($rows) : 0;
    return array_map(fn($value) => round($value, 1), $out);
}
$mine=array_values(array_filter($rows,fn($r)=>(int)$r['monitor_id']===$monitorId));$mineMetrics=metrics($mine);$allMetrics=metrics($rows);$studentMap=[];foreach($mine as $r){$id=(int)$r['student_id'];if(!isset($studentMap[$id]))$studentMap[$id]=['student_id'=>$id,'student_name'=>$r['student_name'],'student_email'=>$r['student_email'],'courses'=>0,'total'=>0];$overall=lmsProgressForMetrics((int)$r['lms_features'], $r);$studentMap[$id]['courses']++;$studentMap[$id]['total']+=$overall;}$students=[];foreach($studentMap as $s){$s['overall_progress']=round($s['total']/$s['courses'],1);unset($s['total']);$students[]=$s;}usort($students,fn($a,$b)=>$b['overall_progress']<=>$a['overall_progress']);
$difference=[];foreach(['attendance','recording','assignments','ebooks','overall'] as $key)$difference[$key]=round($mineMetrics[$key]-$allMetrics[$key],1);
$reviewStmt=$db->prepare("SELECT COUNT(*) total, SUM(CASE WHEN s.status IN ('Submitted','APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES') THEN 1 ELSE 0 END) submitted, SUM(CASE WHEN s.status IN ('APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES') THEN 1 ELSE 0 END) reviewed, SUM(CASE WHEN s.status='Submitted' THEN 1 ELSE 0 END) awaiting_review FROM assignment_submissions s JOIN assignments a ON a.assignment_id=s.assignment_id JOIN chapters ch ON ch.chapter_id=a.chapter_id JOIN enrollments e ON e.student_id=s.student_id AND e.CourseID=ch.CourseID WHERE e.monitor_id=? AND e.is_active=1");$reviewStmt->execute([$monitorId]);$reviews=$reviewStmt->fetch(PDO::FETCH_ASSOC);$reviews=['total'=>(int)($reviews['total']??0),'submitted'=>(int)($reviews['submitted']??0),'reviewed'=>(int)($reviews['reviewed']??0),'awaiting_review'=>(int)($reviews['awaiting_review']??0)];$reviews['review_rate']=$reviews['submitted']?round($reviews['reviewed']/$reviews['submitted']*100,1):0;
jsonResponse(['monitor'=>['monitor_id'=>$monitorId,'monitor_name'=>$monitorName],'counts'=>['students'=>count($studentMap),'courses'=>count(array_unique(array_column($mine,'CourseID'))),'enrollments'=>count($mine),'comparison_students'=>count(array_unique(array_column($rows,'student_id')))],'assignment_reviews'=>$reviews,'monitor_average'=>$mineMetrics,'all_students_average'=>$allMetrics,'difference'=>$difference,'students'=>$students,'top_students'=>array_slice($students,0,5),'low_students'=>array_slice(array_reverse($students),0,5)],200);
?>
