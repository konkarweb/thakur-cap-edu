<?php
require __DIR__.'/bootstrap.php';
$path=registrationPath(); $contact=preg_replace('/\D+/', '', $path[1]??'');
if (!$contact) jsonResponse(['error'=>'Contact number is required'],400);
$otp=(string)random_int(100000,999999); $db=registrationDb();
$stmt=$db->prepare('INSERT INTO registration_otps(contact_no,otp_hash,expires_at) VALUES(?,?,DATE_ADD(NOW(),INTERVAL 10 MINUTE)) ON DUPLICATE KEY UPDATE otp_hash=VALUES(otp_hash),expires_at=VALUES(expires_at),created_at=CURRENT_TIMESTAMP');
$stmt->execute([$contact,password_hash($otp,PASSWORD_DEFAULT)]);
$apiKey=getenv('FAST2SMS_API_KEY') ?: 'FH0yYK5NO1b9wgjGra7SpZTus2tmQqCMXDJfAoRxBlvIdWULc8yQCsBcNUrboJX5V0vKPp1wRYlA4gMn';
$url='https://www.fast2sms.com/dev/whatsapp?'.http_build_query(['authorization'=>$apiKey,'message_id'=>'2697','numbers'=>$contact,'variables_values'=>$otp]);
$ch=curl_init($url); curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>20]); $sms=curl_exec($ch); curl_close($ch);
$registration=saveRegistration(registrationInput()); registrationResponse([['Status'=>'Successful','Response'=>$sms,'RegID'=>$registration['RegID']]]);
