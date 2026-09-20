<?php
require __DIR__.'/bootstrap.php';
$path=registrationPath(); $resource=$path[1]??''; $type=urldecode($path[2]??'');
if ($resource === 'Offerings') registrationResponse(offeringRows($type));
if ($resource !== 'Courses') jsonResponse(['error'=>'Invalid resource'],400);
$stmt=registrationDb()->prepare("SELECT c.CourseID,c.CourseTitle,c.CourseSubTitle,c.CourseType,c.CourseDesc,c.CourseDate,c.CourseLocation,c.CourseBy,c.Language,c.Fees,c.Time,(SELECT COUNT(r.RegID) FROM Registrations r WHERE r.CourceID=c.CourseID) Count FROM Courses c WHERE c.CourseType=? AND COALESCE(c.Completed,'')<>'X' ORDER BY c.CourseID DESC");
$stmt->execute([$type]); registrationResponse($stmt->fetchAll(PDO::FETCH_ASSOC));
