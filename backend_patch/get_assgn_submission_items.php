<?php
require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";
$user=authenticate();allowRole($user,['ADMIN','MONITOR','STUDENT']);$submissionId=(int)($_GET['submission_id']??0);if($submissionId<=0)jsonResponse(['error'=>'Submission id is required'],400);$db=Database::connect();
$column=$db->query("SHOW COLUMNS FROM assignment_submission_items LIKE 'reply_to_item_id'")->fetch();if(!$column)$db->exec('ALTER TABLE assignment_submission_items ADD COLUMN reply_to_item_id BIGINT UNSIGNED NULL, ADD INDEX idx_submission_reply (reply_to_item_id)');
$check=$db->prepare('SELECT assignment_id,student_id,monitor_id,course_id FROM vw_student_course_assignment_report WHERE submission_id=?');$check->execute([$submissionId]);$submission=$check->fetch();if(!$submission)jsonResponse(['error'=>'Assignment Submission not found'],404);if($user['role_name']==='MONITOR'&&(int)$submission['monitor_id']!==(int)$user['user_id'])jsonResponse(['error'=>'Access denied. Student is not assigned to this monitor.'],403);if($user['role_name']==='STUDENT'&&(int)$submission['student_id']!==(int)$user['user_id'])jsonResponse(['error'=>'Access denied.'],403);
if ($user['role_name'] === 'STUDENT') {
    require_once API_ROOT . '/utils/LmsFeatures.php';
    requireStudentCourseAccess($db, (int)$user['user_id'], (int)$submission['course_id']);
    requireLmsFeature($db, (int)$submission['course_id'], LMS_ASSIGNMENTS);
}
$stmt=$db->prepare("SELECT a.item_id,a.submission_id,a.descr,a.image1,a.image1_descr,a.image2,a.image2_descr,a.image3,a.image3_descr,a.image4,a.image4_descr,a.image5,a.image5_descr,a.uploaded_on,a.user_id,a.reply_to_item_id,u.full_name user_full_name,u.role_id,reply.descr reply_descr,reply.image1 reply_image,reply_user.full_name reply_user_name FROM assignment_submission_items a JOIN users u ON u.user_id=a.user_id LEFT JOIN assignment_submission_items reply ON reply.item_id=a.reply_to_item_id AND reply.submission_id=a.submission_id LEFT JOIN users reply_user ON reply_user.user_id=reply.user_id WHERE a.submission_id=? ORDER BY a.uploaded_on,a.item_id");$stmt->execute([$submissionId]);jsonResponse(['submission_id'=>$submissionId,'count'=>$stmt->rowCount(),'data'=>$stmt->fetchAll(PDO::FETCH_ASSOC)],200);
?>
