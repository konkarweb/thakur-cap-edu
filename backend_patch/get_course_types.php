<?php
require_once API_ROOT . '/config/auth.php';
require_once API_ROOT . '/utils/Response.php';
require_once API_ROOT . '/config/database.php';

authenticate();
$db = Database::connect();
$types = $db->query('SELECT course_type AS CourseType, title AS CourseTypeDesc, lms_features
    FROM course_offerings ORDER BY course_type')->fetchAll(PDO::FETCH_ASSOC);
jsonResponse(['count' => count($types), 'data' => $types], 200);
