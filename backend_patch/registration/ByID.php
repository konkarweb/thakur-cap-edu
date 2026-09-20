<?php
require __DIR__.'/bootstrap.php';
$path=registrationPath(); $resource=$path[1]??''; $id=(int)($path[2]??0);
if ($resource !== 'Courses' || !$id) jsonResponse(['error'=>'Invalid course request'],400);
$course=courseById($id); registrationResponse($course ? [$course] : []);
