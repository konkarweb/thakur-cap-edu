<?php

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
allowRole($user, ["ADMIN", "MONITOR"]);

$courseType = trim($_GET['course_type'] ?? '');
if ($courseType === '') {
    jsonResponse(["error" => "course_type is required"], 400);
}

$db = Database::connect();
$stmt = $db->prepare("SELECT * FROM course_offerings WHERE course_type = ? LIMIT 1");
$stmt->execute([$courseType]);
$offering = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$offering) {
    jsonResponse(["data" => null], 200);
}

$offering['highlights'] = json_decode($offering['highlights_json'] ?: '[]', true) ?: [];
$offering['sections'] = json_decode($offering['sections_json'] ?: '[]', true) ?: [];
unset($offering['highlights_json'], $offering['sections_json']);

jsonResponse(["data" => $offering], 200);
