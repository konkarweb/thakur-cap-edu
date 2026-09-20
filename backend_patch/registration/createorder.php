<?php
require __DIR__.'/bootstrap.php';
$path=registrationPath(); $transactionId=$path[1]??''; $registration=registrationByTransaction($transactionId);
if (!$registration) jsonResponse(['error'=>'Registration not found'],404);
$course=courseById((int)$registration['CourceID']); if (!$course) jsonResponse(['error'=>'Course not found'],404);
if ($registration['PaymentStatus']==='Paid') registrationResponse([['Status'=>'Already Paid','order_id'=>'','amount'=>'','currency'=>'']]);
$amount=(float)$course['Fees'];
if ($amount<=0) { registrationDb()->prepare("UPDATE Registrations SET PaymentStatus='Free' WHERE RegID=?")->execute([$registration['RegID']]); $result=array_merge($course,$registration,['PaymentStatus'=>'Free','Status'=>'Free','order_id'=>'','amount'=>'','currency'=>'']); sendRegistrationMail($registration,$course); registrationResponse([$result]); }
$keyId=getenv('RAZORPAY_KEY_ID') ?: 'rzp_live_1KBN81V4vtMQBt'; $secret=getenv('RAZORPAY_KEY_SECRET') ?: 'N0wij0ZOXbmfJOLhylVFDgqw';
$ch=curl_init('https://api.razorpay.com/v1/orders'); curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>json_encode(['amount'=>(int)round($amount*100),'currency'=>'INR','receipt'=>$transactionId,'payment_capture'=>1]),CURLOPT_USERPWD=>$keyId.':'.$secret,CURLOPT_HTTPHEADER=>['Content-Type: application/json'],CURLOPT_TIMEOUT=>30]);
$raw=curl_exec($ch); $status=curl_getinfo($ch,CURLINFO_HTTP_CODE); curl_close($ch); $order=json_decode($raw,true)?:[];
if ($status<200||$status>=300) jsonResponse(['error'=>$order['error']['description']??'Unable to create payment order'],502);
$order['Status']='Not Paid'; registrationResponse([$order]);
