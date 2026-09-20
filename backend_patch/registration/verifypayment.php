<?php
require __DIR__.'/bootstrap.php';
$path=registrationPath(); [$paymentId,$orderId,$signature,$transactionId]=array_pad(array_slice($path,1,4),4,'');
$secret=getenv('RAZORPAY_KEY_SECRET') ?: 'N0wij0ZOXbmfJOLhylVFDgqw';
if (!hash_equals(hash_hmac('sha256',$orderId.'|'.$paymentId,$secret),$signature)) jsonResponse(['error'=>'Payment signature verification failed'],404);
$registration=registrationByTransaction($transactionId); if (!$registration) jsonResponse(['error'=>'Registration not found'],404);
registrationDb()->prepare("UPDATE Registrations SET PaymentStatus='Paid',OrderID=? WHERE RegID=?")->execute([$orderId,$registration['RegID']]);
$course=courseById((int)$registration['CourceID']); $result=array_merge($course?:[],$registration,['PaymentStatus'=>'Paid','OrderID'=>$orderId,'Status'=>'Paid']);
if ($course) sendRegistrationMail($registration,$course); registrationResponse([$result]);
