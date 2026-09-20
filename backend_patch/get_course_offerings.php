<?php

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
allowRole($user, ["ADMIN"]);

$db = Database::connect();
$stmt = $db->query("SELECT course_type, title, subtitle, menu_subtitle, image_url, is_active, show_on_home, updated_at FROM course_offerings ORDER BY course_type");
jsonResponse(["data" => $stmt->fetchAll(PDO::FETCH_ASSOC)], 200);
