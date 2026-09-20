<?php
require_once __DIR__ . '/../../../../xampp/htdocs/edu/api/config/database.php';
$db = Database::connect();
$exists = $db->query("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='course_offerings' AND COLUMN_NAME='menu_subtitle'")->fetchColumn();
if (!$exists) $db->exec("ALTER TABLE course_offerings ADD COLUMN menu_subtitle VARCHAR(300) NOT NULL DEFAULT '' AFTER subtitle");
$defaults = ['Level 0'=>'Level 0', 'Level 1'=>'Beginner program', 'Level 2'=>'Advanced program', 'Level 3'=>'Mentorship program'];
$stmt = $db->prepare("UPDATE course_offerings SET menu_subtitle=? WHERE course_type=? AND menu_subtitle=''");
foreach ($defaults as $type => $subtitle) $stmt->execute([$subtitle, $type]);
$db->exec("UPDATE course_offerings SET menu_subtitle=subtitle WHERE menu_subtitle='' ");
echo "course offering menu subtitle migration complete\n";
