<?php

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
allowRole($user, ["ADMIN"]);
$data = json_decode(file_get_contents("php://input"), true) ?: [];

$courseType = trim($data['course_type'] ?? '');
$title = trim($data['title'] ?? '');
if ($courseType === '' || $title === '') {
    jsonResponse(["error" => "course_type and title are required"], 400);
}

$decodeList = static function ($value, string $field): array {
    if (is_array($value)) return $value;
    $decoded = json_decode((string)$value, true);
    if (!is_array($decoded)) jsonResponse(["error" => "$field must be valid JSON"], 400);
    return $decoded;
};

$highlights = $decodeList($data['highlights'] ?? [], 'highlights');
$sections = $decodeList($data['sections'] ?? [], 'sections');
$features = array_key_exists('lms_features', $data)
    ? filter_var($data['lms_features'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => 15]])
    : null;
if ($features === false) jsonResponse(['error' => 'Invalid LMS feature selection.'], 422);
$db = Database::connect();
$stmt = $db->prepare(<<<SQL
INSERT INTO course_offerings
    (course_type, title, subtitle, menu_subtitle, overview, highlights_json, sections_json, image_url, is_active, show_on_home, lms_features)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, 15))
ON DUPLICATE KEY UPDATE
    title = VALUES(title), subtitle = VALUES(subtitle), menu_subtitle = VALUES(menu_subtitle), overview = VALUES(overview),
    highlights_json = VALUES(highlights_json), sections_json = VALUES(sections_json),
    image_url = VALUES(image_url), is_active = VALUES(is_active), show_on_home = VALUES(show_on_home),
    lms_features = COALESCE(?, lms_features)
SQL);
$stmt->execute([
    $courseType,
    $title,
    $data['subtitle'] ?? '',
    $data['menu_subtitle'] ?? '',
    $data['overview'] ?? '',
    json_encode(array_values($highlights), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    json_encode(array_values($sections), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    $data['image_url'] ?? '',
    !empty($data['is_active']) ? 1 : 0,
    !empty($data['show_on_home']) ? 1 : 0,
    $features, $features,
]);

$typeDescription = trim($data['type_description'] ?? $data['subtitle'] ?? '');
$typeCheck = $db->prepare("SELECT CourseTypeID FROM CourseType WHERE CourseType = ? LIMIT 1");
$typeCheck->execute([$courseType]);
if ($typeCheck->fetchColumn()) {
    $typeUpdate = $db->prepare("UPDATE CourseType SET CourseTypeDesc = ? WHERE CourseType = ?");
    $typeUpdate->execute([$typeDescription, $courseType]);
} else {
    $typeInsert = $db->prepare("INSERT INTO CourseType (CourseType, CourseTypeDesc) VALUES (?, ?)");
    $typeInsert->execute([$courseType, $typeDescription]);
}

jsonResponse(["message" => "Course offering updated successfully", "course_type" => $courseType], 200);
