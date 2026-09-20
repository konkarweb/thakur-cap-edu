<?php
require __DIR__.'/bootstrap.php';
$path=registrationPath(); $contact=preg_replace('/\D+/', '', $path[1]??''); $otp=$path[2]??'';
$stmt=registrationDb()->prepare('SELECT otp_hash FROM registration_otps WHERE contact_no=? AND expires_at>=NOW()'); $stmt->execute([$contact]); $hash=$stmt->fetchColumn();
if (!$hash || !password_verify($otp,$hash)) jsonResponse(['error'=>'Invalid or expired OTP'],404);
registrationDb()->prepare('DELETE FROM registration_otps WHERE contact_no=?')->execute([$contact]);
registrationResponse(['Text'=>'OTP Verified successfully','Status'=>'Success']);
