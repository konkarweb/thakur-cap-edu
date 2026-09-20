<?php
require __DIR__.'/bootstrap.php';
$path=registrationPath(); $resource=$path[1]??'';
if ($resource === 'Offerings') registrationResponse(offeringRows());
if ($resource !== 'Courses') jsonResponse(['error'=>'Invalid resource'],400);
$stmt=registrationDb()->query("SELECT c.CourseID,c.CourseTitle,c.CourseSubTitle,c.CourseType,c.CourseDesc,c.CourseDate,c.CourseLocation,c.CourseBy,c.Language,c.Fees,c.Time,(SELECT COUNT(r.RegID) FROM Registrations r WHERE r.CourceID=c.CourseID) Count FROM Courses c ORDER BY c.CourseID DESC");
registrationResponse($stmt->fetchAll(PDO::FETCH_ASSOC));
