<?php
require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";
require_once API_ROOT . "/utils/ProgressSnapshot.php";
require_once API_ROOT . "/utils/AssignmentSubmissionNotification.php";

$user = authenticate();
allowRole($user, ['ADMIN','MONITOR']);
$data = !empty($_POST) ? $_POST : (json_decode(file_get_contents('php://input'), true) ?: []);
$submissionId = (int)($data['submission_id'] ?? 0);
$status = strtoupper(trim($data['status'] ?? ''));
$comment = trim($data['comment'] ?? '');
$replyTo = (int)($data['reply_to_item_id'] ?? 0);
$allowed = ['APPROVED','INCORRECT_ANSWER','NEEDS_CHANGES'];
if ($submissionId <= 0 || !in_array($status, $allowed, true)) jsonResponse(['error'=>'Submission and review status are required'],400);
$hasImage = false;
foreach (range(1,5) as $index) if (!empty($_FILES["image$index"]['name'])) { $hasImage = true; break; }
if ($comment === '' && !$hasImage) jsonResponse(['error'=>'Add a comment or at least one image'],400);

$db = Database::connect();
$column = $db->query("SHOW COLUMNS FROM assignment_submission_items LIKE 'reply_to_item_id'")->fetch();
if (!$column) $db->exec('ALTER TABLE assignment_submission_items ADD COLUMN reply_to_item_id BIGINT UNSIGNED NULL, ADD INDEX idx_submission_reply (reply_to_item_id)');
$stmt = $db->prepare("SELECT s.student_id,a.assignment_id,ch.CourseID,e.monitor_id FROM assignment_submissions s JOIN assignments a ON a.assignment_id=s.assignment_id JOIN chapters ch ON ch.chapter_id=a.chapter_id LEFT JOIN enrollments e ON e.student_id=s.student_id AND e.CourseID=ch.CourseID WHERE s.submission_id=? LIMIT 1");
$stmt->execute([$submissionId]);
$submission = $stmt->fetch(PDO::FETCH_ASSOC);
if (!$submission) jsonResponse(['error'=>'Submission not found'],404);
if ($user['role_name'] === 'MONITOR' && (int)$submission['monitor_id'] !== (int)$user['user_id']) jsonResponse(['error'=>'This student is not assigned to you for this course'],403);
if ($replyTo > 0) { $replyCheck=$db->prepare('SELECT 1 FROM assignment_submission_items WHERE item_id=? AND submission_id=?'); $replyCheck->execute([$replyTo,$submissionId]); if(!$replyCheck->fetchColumn()) jsonResponse(['error'=>'Original message was not found'],422); }

$images = array_fill(1, 5, null);
$uploadBase = PROJECT_ROOT . "/uploads/assignment_submissions/submission_$submissionId";
foreach (range(1,5) as $index) {
    $key = "image$index";
    if (empty($_FILES[$key]['name'])) continue;
    if ($_FILES[$key]['error'] !== UPLOAD_ERR_OK || $_FILES[$key]['size'] > 5 * 1024 * 1024) jsonResponse(['error'=>'Each image must be under 5 MB'],422);
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($_FILES[$key]['tmp_name']);
    $extensions = ['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp','image/gif'=>'gif'];
    if (!isset($extensions[$mime])) jsonResponse(['error'=>'Only JPG, PNG, WEBP or GIF images are allowed'],422);
    if (!is_dir($uploadBase) && !mkdir($uploadBase,0775,true)) jsonResponse(['error'=>'Unable to create upload directory'],500);
    $fileName = 'review_'.$index.'_'.bin2hex(random_bytes(8)).'.'.$extensions[$mime];
    if (!move_uploaded_file($_FILES[$key]['tmp_name'],$uploadBase.'/'.$fileName)) jsonResponse(['error'=>'Unable to upload review image'],500);
    $images[$index] = "/uploads/assignment_submissions/submission_$submissionId/$fileName";
}

$db->beginTransaction();
try {
    $item = $db->prepare("INSERT INTO assignment_submission_items(submission_id,descr,image1,image2,image3,image4,image5,user_id,reply_to_item_id) VALUES(?,?,?,?,?,?,?,?,?)");
    $item->execute([$submissionId,$comment,$images[1],$images[2],$images[3],$images[4],$images[5],$user['user_id'],$replyTo?:null]);
    $update = $db->prepare('UPDATE assignment_submissions SET status=?,last_updated=NOW() WHERE submission_id=?');
    $update->execute([$status,$submissionId]);
    $db->commit();
    recordProgressSnapshot($db,(int)$submission['student_id'],(int)$submission['CourseID']);
    notifyAssignmentActivity($db,$submissionId,(int)$user['user_id'],$user['role_name'],'reviewed the assignment as '.str_replace('_',' ',strtolower($status)));
    jsonResponse(['message'=>'Review saved successfully','status'=>$status],200);
} catch (Throwable $error) {
    if ($db->inTransaction()) $db->rollBack();
    error_log($error->getMessage());
    jsonResponse(['error'=>'Unable to save assignment review'],500);
}
?>
