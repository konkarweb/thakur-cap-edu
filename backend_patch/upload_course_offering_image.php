<?php
require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
$user = authenticate();
allowRole($user, ["ADMIN"]);

if (!isset($_FILES['image']) || $_FILES['image']['error'] !== UPLOAD_ERR_OK) jsonResponse(["error" => "Select an image to upload"], 400);
$file = $_FILES['image'];
$allowed = ['image/jpeg'=>'jpg', 'image/png'=>'png', 'image/webp'=>'webp'];
$mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
if (!isset($allowed[$mime])) jsonResponse(["error" => "Only JPG, PNG and WebP images are supported"], 400);
if ($file['size'] > 5 * 1024 * 1024) jsonResponse(["error" => "Image must be 5 MB or smaller"], 400);

$uploadDir = PROJECT_ROOT . '/uploads/course-offerings/';
if (!is_dir($uploadDir) && !mkdir($uploadDir, 0775, true)) jsonResponse(["error" => "Unable to create upload folder"], 500);
$fileName = bin2hex(random_bytes(12)) . '.' . $allowed[$mime];
if (!move_uploaded_file($file['tmp_name'], $uploadDir . $fileName)) jsonResponse(["error" => "Image upload failed"], 500);
$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$url = $scheme . '://' . $_SERVER['HTTP_HOST'] . '/uploads/course-offerings/' . $fileName;
jsonResponse(["message" => "Upload successful", "url" => $url], 200);
