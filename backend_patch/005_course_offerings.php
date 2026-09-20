<?php

require_once __DIR__ . '/../../../../xampp/htdocs/edu/api/config/database.php';

$db = Database::connect();
$db->exec(<<<SQL
CREATE TABLE IF NOT EXISTS course_offerings (
    course_type VARCHAR(200) NOT NULL PRIMARY KEY,
    title VARCHAR(400) NOT NULL,
    subtitle TEXT NOT NULL,
    overview TEXT NOT NULL,
    highlights_json LONGTEXT NOT NULL,
    sections_json LONGTEXT NOT NULL,
    image_url TEXT NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL);

$seedJson = getenv('COURSE_SEED_JSON');
if ($seedJson) {
    $programs = json_decode($seedJson, true, 512, JSON_THROW_ON_ERROR);
    $stmt = $db->prepare(<<<SQL
INSERT INTO course_offerings
    (course_type, title, subtitle, overview, highlights_json, sections_json, image_url, is_active)
VALUES (?, ?, ?, ?, ?, ?, ?, 1)
ON DUPLICATE KEY UPDATE
    title = VALUES(title), subtitle = VALUES(subtitle), overview = VALUES(overview),
    highlights_json = VALUES(highlights_json), sections_json = VALUES(sections_json),
    image_url = VALUES(image_url), is_active = VALUES(is_active)
SQL);

    foreach ($programs as $program) {
        $stmt->execute([
            $program['level'],
            $program['title'],
            $program['description'] ?? '',
            $program['detail'] ?? '',
            json_encode(array_column($program['dtpoints'] ?? [], 'bullet'), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            json_encode($program['additionalDetails']['topics'] ?? [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            $program['image'] ?? '',
        ]);
    }
}

echo "course_offerings migration complete\n";
