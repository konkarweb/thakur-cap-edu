<?php
require_once __DIR__ . '/../../../../xampp/htdocs/edu/api/config/database.php';
$db = Database::connect();
$exists = $db->query("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='course_offerings' AND COLUMN_NAME='show_on_home'")->fetchColumn();
if (!$exists) $db->exec("ALTER TABLE course_offerings ADD COLUMN show_on_home TINYINT(1) NOT NULL DEFAULT 1 AFTER is_active");
$db->exec("UPDATE course_offerings SET show_on_home=0 WHERE course_type='Level 0'");
echo "course offering home visibility migration complete\n";
