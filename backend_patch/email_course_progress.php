<?php
require_once API_ROOT . '/utils/LmsFeatures.php';

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";
require_once API_ROOT . "/vendor/autoload.php";
require_once API_ROOT . "/utils/EbookSchedule.php";

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

$user = authenticate();
allowRole($user, ["ADMIN"]);
$data = json_decode(file_get_contents('php://input'), true) ?: [];
$courseId = (int)($data['course_id'] ?? 0);
$studentIds = array_values(array_unique(array_filter(array_map('intval', $data['student_ids'] ?? []))));
if ($courseId <= 0 || !$studentIds) jsonResponse(["error" => "course_id and at least one student are required"], 400);
if (count($studentIds) > 100) jsonResponse(["error" => "A maximum of 100 reports can be shared at once"], 400);

$db = Database::connect();
$courseStmt = $db->prepare("SELECT CourseTitle, CourseSubTitle FROM Courses WHERE CourseID = ?");
$courseStmt->execute([$courseId]);
$course = $courseStmt->fetch(PDO::FETCH_ASSOC);
if (!$course) jsonResponse(["error" => "Course not found"], 404);

$features = lmsCourseFeatures($db, $courseId);
$scoreSql = lmsSnapshotScoreSql((string)$features);
$count = function ($sql) use ($db, $courseId) { $s=$db->prepare($sql);$s->execute([$courseId]);return (int)$s->fetchColumn(); };
$lecturesDone = $count("SELECT COUNT(*) FROM lectures WHERE CourseID=? AND CONCAT(lecture_date,' ',COALESCE(lecture_time,'00:00:00'))<=NOW()");
$uploadedRecordings = $count("SELECT COUNT(*) FROM lectures WHERE CourseID=? AND video_id IS NOT NULL AND video_id<>''");
$totalAssignments = $count("SELECT COUNT(*) FROM assignments a JOIN chapters c ON c.chapter_id=a.chapter_id WHERE c.CourseID=? AND a.is_active=1");
$totalEbooks = $count("SELECT COUNT(*) FROM course_ebooks WHERE CourseID=? AND is_active=1");

$allStmt = $db->prepare("SELECT DISTINCT e.student_id,u.full_name,u.email FROM enrollments e JOIN users u ON u.user_id=e.student_id WHERE e.CourseID=? ORDER BY u.full_name");
$allStmt->execute([$courseId]);
$courseStudents = $allStmt->fetchAll(PDO::FETCH_ASSOC);
$courseStudentMap = [];
foreach ($courseStudents as $student) $courseStudentMap[(int)$student['student_id']] = $student;
foreach ($studentIds as $studentId) if (!isset($courseStudentMap[$studentId])) jsonResponse(["error" => "One or more selected students are not enrolled in this course"], 400);

function reportMetrics(PDO $db, int $studentId, int $courseId, int $lecturesDone, int $uploadedRecordings, int $totalAssignments, int $totalEbooks, int $features): array {
    $s=$db->prepare("SELECT COUNT(DISTINCT CASE WHEN a.status='PRESENT' THEN l.lecture_id END) attended FROM lectures l LEFT JOIN attendance a ON a.lecture_id=l.lecture_id AND a.student_id=? WHERE l.CourseID=? AND CONCAT(l.lecture_date,' ',COALESCE(l.lecture_time,'00:00:00'))<=NOW()");$s->execute([$studentId,$courseId]);$attended=(int)$s->fetchColumn();
    $s=$db->prepare("SELECT COUNT(DISTINCT CASE WHEN a.rec_is_completed=1 THEN l.lecture_id END) completed,COALESCE(AVG(COALESCE(a.rec_watched_percent,0)),0) progress,SUM(a.rec_watch_seconds) watch_seconds FROM lectures l LEFT JOIN attendance a ON a.lecture_id=l.lecture_id AND a.student_id=? WHERE l.CourseID=? AND l.video_id IS NOT NULL AND l.video_id<>''");$s->execute([$studentId,$courseId]);$recording=$s->fetch(PDO::FETCH_ASSOC);
    $s=$db->prepare("SELECT COUNT(DISTINCT CASE WHEN sub.status IN ('Submitted','APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES') THEN a.assignment_id END) completed FROM assignments a JOIN chapters c ON c.chapter_id=a.chapter_id LEFT JOIN assignment_submissions sub ON sub.assignment_id=a.assignment_id AND sub.student_id=? WHERE c.CourseID=? AND a.is_active=1");$s->execute([$studentId,$courseId]);$assignments=(int)$s->fetchColumn();
    $s=$db->prepare("SELECT ce.book_name,ce.reading_start_date,ce.reading_due_date,ROUND(COALESCE(ep.watched_percent,0),1) progress,COALESCE(ep.is_completed,0) completed FROM course_ebooks ce LEFT JOIN ebook_progress ep ON ep.ebook_id=ce.ebook_id AND ep.student_id=? WHERE ce.CourseID=? AND ce.is_active=1 ORDER BY ce.ebook_order,ce.ebook_id");$s->execute([$studentId,$courseId]);$ebooks=$s->fetchAll(PDO::FETCH_ASSOC);
    foreach($ebooks as &$book){$book['expected']=ebookExpectedPercent($book['reading_start_date'],$book['reading_due_date']);$book['variance']=round((float)$book['progress']-(float)$book['expected'],1);$book['schedule_score']=ebookScheduleScore((float)$book['progress'],(float)$book['expected']);$book['schedule_status']=ebookScheduleStatus((float)$book['progress'],(float)$book['expected']);}unset($book);
    $ebookProgress=count($ebooks)?round(array_sum(array_column($ebooks,'progress'))/count($ebooks),1):0;$completedEbooks=count(array_filter($ebooks,fn($book)=>(int)$book['completed']===1));
    $metrics=['attendance'=> $lecturesDone?round($attended/$lecturesDone*100,1):0,'recording'=>round((float)($recording['progress']??0),1),'assignments'=>$totalAssignments?round($assignments/$totalAssignments*100,1):0,'ebooks'=>$ebookProgress];
    $metrics['overall']=lmsProgressForMetrics($features, $metrics);
    return ['percent'=>$metrics,'counts'=>['attended'=>$attended,'lectures_done'=>$lecturesDone,'recordings_completed'=>(int)($recording['completed']??0),'recordings_watch_seconds'=>$recording['watch_seconds'] ?? null,'recordings_total'=>$uploadedRecordings,'assignments_completed'=>$assignments,'assignments_total'=>$totalAssignments,'ebooks_completed'=>$completedEbooks,'ebooks_total'=>$totalEbooks],'ebooks'=>$ebooks];
}

$allMetrics=[];
foreach ($courseStudents as $student) $allMetrics[] = reportMetrics($db,(int)$student['student_id'],$courseId,$lecturesDone,$uploadedRecordings,$totalAssignments,$totalEbooks,$features)['percent'];
$empty=['attendance'=>0,'recording'=>0,'assignments'=>0,'ebooks'=>0,'overall'=>0];$average=$empty;
if($allMetrics){foreach(array_keys($average) as $key)$average[$key]=round(array_sum(array_column($allMetrics,$key))/count($allMetrics),1);usort($allMetrics,fn($a,$b)=>$b['overall']<=>$a['overall']);}
$high=$allMetrics[0]??$empty;$low=$allMetrics?end($allMetrics):$empty;

function esc($value){return htmlspecialchars((string)$value,ENT_QUOTES,'UTF-8');}
function metricCards(array $metrics): string { $html='';foreach(['overall'=>'Overall','attendance'=>'Attendance','recording'=>'Recordings','assignments'=>'Assignments','ebooks'=>'Ebooks'] as $key=>$label)$html.='<td style="padding:10px;background:#f4f7ff;border:1px solid #e2e8f6"><small style="color:#758197">'.esc($label).'</small><br><strong style="font-size:18px;color:#294eb9">'.esc($metrics[$key]).'%</strong></td>';return $html; }
function trendRows(array $rows): string {if(!$rows)return '<tr><td colspan="6" style="padding:10px;color:#7d8799">No historical snapshots available yet.</td></tr>';$html='';foreach($rows as $row)$html.='<tr><td style="padding:7px;border-bottom:1px solid #edf0f4">'.esc($row['label']).'</td><td>'.esc($row['overall_progress']).'%</td><td>'.esc($row['attendance_progress']).'%</td><td>'.esc($row['recording_progress']).'%</td><td>'.esc($row['assignment_progress']).'%</td><td>'.esc($row['ebook_progress']).'%</td></tr>';return $html;}

function configureMailer(): PHPMailer {
    $mail=new PHPMailer(true);$mail->isSMTP();$mail->Host=getenv('SMTP_HOST')?:'smtp.hostinger.com';$mail->SMTPAuth=true;$mail->Username=getenv('SMTP_USERNAME')?:'contact@thakurcapital.com';$mail->Password=getenv('SMTP_PASSWORD')?:'4yABzH3;B';$mail->SMTPSecure=PHPMailer::ENCRYPTION_STARTTLS;$mail->Port=(int)(getenv('SMTP_PORT')?:587);$mail->CharSet='UTF-8';$mail->setFrom($mail->Username,'Thakur Capital Learning');$mail->isHTML(true);return $mail;
}

$sent=[];$failed=[];
foreach($studentIds as $studentId){
    $student=$courseStudentMap[$studentId];$report=reportMetrics($db,$studentId,$courseId,$lecturesDone,$uploadedRecordings,$totalAssignments,$totalEbooks,$features);
    $trendStmt=$db->prepare("SELECT CONCAT(YEAR(snapshot_date),'-W',LPAD(WEEK(snapshot_date,3),2,'0')) label,ROUND(AVG($scoreSql),1) overall_progress,ROUND(AVG(attendance_progress),1) attendance_progress,ROUND(AVG(recording_progress),1) recording_progress,ROUND(AVG(assignment_progress),1) assignment_progress,ROUND(AVG(ebook_progress),1) ebook_progress,MIN(snapshot_date) period_start FROM student_progress_snapshots WHERE student_id=? AND CourseID=? AND snapshot_date>=DATE_SUB(CURDATE(),INTERVAL 8 WEEK) GROUP BY YEAR(snapshot_date),WEEK(snapshot_date,3) ORDER BY period_start DESC");$trendStmt->execute([$studentId,$courseId]);$weekly=$trendStmt->fetchAll(PDO::FETCH_ASSOC);
    $trendStmt=$db->prepare("SELECT DATE_FORMAT(snapshot_date,'%b %Y') label,ROUND(AVG($scoreSql),1) overall_progress,ROUND(AVG(attendance_progress),1) attendance_progress,ROUND(AVG(recording_progress),1) recording_progress,ROUND(AVG(assignment_progress),1) assignment_progress,ROUND(AVG(ebook_progress),1) ebook_progress,MIN(snapshot_date) period_start FROM student_progress_snapshots WHERE student_id=? AND CourseID=? AND snapshot_date>=DATE_SUB(CURDATE(),INTERVAL 6 MONTH) GROUP BY YEAR(snapshot_date),MONTH(snapshot_date) ORDER BY period_start DESC");$trendStmt->execute([$studentId,$courseId]);$monthly=$trendStmt->fetchAll(PDO::FETCH_ASSOC);
    $ebookRows='';foreach($report['ebooks'] as $book){$variance=(float)$book['variance'];$ebookRows.='<tr><td style="padding:7px;border-bottom:1px solid #edf0f4">'.esc($book['book_name']).'<br><small>Schedule: '.esc($book['reading_start_date']?:'Not set').' to '.esc($book['reading_due_date']?:'Not set').'</small></td><td style="padding:7px;text-align:right"><b>Actual '.esc($book['progress']).'%</b><br><small>Expected today '.esc($book['expected']).'%</small></td><td style="padding:7px;text-align:right"><b>'.esc(str_replace('_',' ',ucfirst($book['schedule_status']))).'</b><br><small>'.($variance>=0?'+':'').esc($variance).'% vs expected · Score '.esc($book['schedule_score']).'%</small></td></tr>';}if(!$ebookRows)$ebookRows='<tr><td colspan="3">No ebooks assigned.</td></tr>';
    $c=$report['counts'];$body='<div style="font-family:Arial,sans-serif;background:#f4f6fa;padding:24px;color:#243047"><div style="max-width:760px;margin:auto;background:white;border-radius:14px;overflow:hidden"><div style="padding:25px;background:#17356f;color:white"><small>LEARNING PROGRESS REPORT</small><h2 style="margin:7px 0">'.esc($course['CourseTitle']).'</h2><p style="margin:0;color:#cbd8f6">Prepared for '.esc($student['full_name']).' on '.date('d M Y').'</p></div><div style="padding:22px"><h3>Current progress</h3><table style="width:100%;border-spacing:6px"><tr>'.metricCards($report['percent']).'</tr></table><p style="color:#647187">Lectures attended: <b>'.$c['attended'].'/'.$c['lectures_done'].'</b> &nbsp; Recordings watched: <b>'.$c['recordings_completed'].'/'.$c['recordings_total'].'</b> &nbsp; Recording time: <b>'.($c['recordings_watch_seconds'] === null ? 'Unavailable' : round($c['recordings_watch_seconds']/60, 1).' min').'</b> &nbsp; Assignments: <b>'.$c['assignments_completed'].'/'.$c['assignments_total'].'</b> &nbsp; Ebooks completed: <b>'.$c['ebooks_completed'].'/'.$c['ebooks_total'].'</b></p><h3>Ebook progress</h3><table style="width:100%;border-collapse:collapse"><tr style="background:#f5f7fa"><th style="padding:7px;text-align:left">Ebook</th><th style="text-align:right">Progress</th><th style="text-align:right">Status</th></tr>'.$ebookRows.'</table><h3>Weekly progress</h3><table style="width:100%;border-collapse:collapse;font-size:12px"><tr style="background:#f5f7fa"><th>Week</th><th>Overall</th><th>Attendance</th><th>Recordings</th><th>Assignments</th><th>Ebooks</th></tr>'.trendRows($weekly).'</table><h3>Monthly progress</h3><table style="width:100%;border-collapse:collapse;font-size:12px"><tr style="background:#f5f7fa"><th>Month</th><th>Overall</th><th>Attendance</th><th>Recordings</th><th>Assignments</th><th>Ebooks</th></tr>'.trendRows($monthly).'</table><h3>Anonymous course comparison</h3><p style="font-size:12px;color:#758197">No student names or identities are included in this comparison.</p><table style="width:100%;border-collapse:collapse;font-size:12px"><tr style="background:#f5f7fa"><th style="text-align:left;padding:7px">Benchmark</th><th>Overall</th><th>Attendance</th><th>Recordings</th><th>Assignments</th><th>Ebooks</th></tr>';
    foreach(['Your progress'=>$report['percent'],'Course average'=>$average,'High performance'=>$high,'Lower performance'=>$low] as $label=>$m)$body.='<tr><td style="padding:7px;border-bottom:1px solid #edf0f4">'.esc($label).'</td><td>'.esc($m['overall']).'%</td><td>'.esc($m['attendance']).'%</td><td>'.esc($m['recording']).'%</td><td>'.esc($m['assignments']).'%</td><td>'.esc($m['ebooks']).'%</td></tr>';
    $body.='</table><p style="margin-top:22px;font-size:11px;color:#8b94a3">This report was shared by your course administrator.</p></div></div></div>';
    try{$mail=configureMailer();$mail->addAddress($student['email'],$student['full_name']);$mail->Subject='Your progress report - '.$course['CourseTitle'];$mail->Body=$body;$mail->AltBody='Your learning progress report for '.$course['CourseTitle'].' is available in this email.';$mail->send();$sent[]=['student_id'=>$studentId,'email'=>$student['email']];}
    catch(Exception $exception){error_log('Progress email failed for student '.$studentId.': '.$exception->getMessage());$failed[]=['student_id'=>$studentId,'email'=>$student['email'],'error'=>'Email could not be sent'];}
}
jsonResponse(['message'=>'Progress email processing completed','sent'=>count($sent),'failed'=>count($failed),'sent_to'=>$sent,'failures'=>$failed],$sent?200:500);
?>
