<?php
require __DIR__.'/bootstrap.php';
$path=registrationPath(); if (($path[1]??'') !== 'Registrations') jsonResponse(['error'=>'Invalid resource'],400);
try { registrationResponse([saveRegistration(registrationInput())]); }
catch (InvalidArgumentException $error) { jsonResponse(['error'=>$error->getMessage()],400); }
