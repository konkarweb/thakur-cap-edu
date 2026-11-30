<?php
require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";
$authUser=authenticate(); allowRole($authUser,["ADMIN","MONITOR"]);
$data=json_decode(file_get_contents("php://input"),true)?:[];
$userId=(int)($data['user_id']??0); $fullName=trim((string)($data['full_name']??'')); $email=strtolower(trim((string)($data['email']??'')));
if($userId<=0||$fullName===''||$email==='') jsonResponse(["error"=>"user_id, full_name and email are required"],400);
if(!filter_var($email,FILTER_VALIDATE_EMAIL)) jsonResponse(["error"=>"Enter a valid email address"],400);
$db=Database::connect();
$stmt=$db->prepare("SELECT u.user_id,u.RegID,u.is_active,u.student_tool_access,u.created_at FROM users u INNER JOIN roles r ON r.role_id=u.role_id AND r.role_name='STUDENT' WHERE u.user_id=? LIMIT 1");
$stmt->execute([$userId]); $student=$stmt->fetch(PDO::FETCH_ASSOC);
if(!$student) jsonResponse(["error"=>"Student not found"],404);
if($authUser['role_name']==='MONITOR'){
  $access=$db->prepare("SELECT 1 FROM enrollments WHERE student_id=? AND monitor_id=? LIMIT 1"); $access->execute([$userId,$authUser['user_id']]);
  if(!$access->fetchColumn()) jsonResponse(["error"=>"Access denied. Student is not assigned to this monitor."],403);
}
$duplicate=$db->prepare("SELECT user_id FROM users WHERE LOWER(TRIM(email))=? AND user_id<>? LIMIT 1"); $duplicate->execute([$email,$userId]);
if($duplicate->fetchColumn()) jsonResponse(["error"=>"This email address is already used by another user"],409);
$tools = null;
if (array_key_exists('student_tool_access', $data) && $authUser['role_name'] === 'ADMIN') {
    $tools = filter_var($data['student_tool_access'], FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 0, 'max_range' => 3]]);
    if ($tools === false) jsonResponse(['error' => 'Invalid tool access selection.'], 422);
}
$db->beginTransaction();
try{
  $update=$db->prepare("UPDATE users SET full_name=?,email=?,student_tool_access=COALESCE(?, student_tool_access) WHERE user_id=?"); $update->execute([$fullName,$email,$tools,$userId]);
  if(!empty($student['RegID'])){$registration=$db->prepare("UPDATE Registrations SET EmailID=? WHERE RegID=?");$registration->execute([$email,$student['RegID']]);}
  $db->commit();
}catch(Throwable $error){if($db->inTransaction())$db->rollBack();error_log('Update student error: '.$error->getMessage());jsonResponse(["error"=>"Unable to update student"],500);}
jsonResponse(["message"=>"Student updated successfully","data"=>["user_id"=>$userId,"role_id"=>3,"full_name"=>$fullName,"email"=>$email,"student_tool_access"=>$tools ?? (int)$student['student_tool_access'],"is_active"=>$student['is_active'],"created_at"=>$student['created_at']]],200);
?>
