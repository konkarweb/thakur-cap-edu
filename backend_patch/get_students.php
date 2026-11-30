<?php

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

/**
 * Authenticate User
 */
$user = authenticate();

/**
 * Allow ADMIN & MONITOR
 */
allowRole($user, ["ADMIN", "MONITOR"]);

$db = Database::connect();

/**
 * Get Filters from Query Params
 */
$student_name  = $_GET['student_name']  ?? null;
$student_email = $_GET['student_email'] ?? null;
$is_active     = $_GET['is_active']     ?? null;
$CourseType    = $_GET['CourseType']   ?? null;
$course_id     = $_GET['course_id']     ?? null;

$CourseTitle   = $_GET['CourseTitle']   ?? null;

/**
 * Base Query
 */
$sql = "
    SELECT
        MIN(e.enrollment_id) AS enrollment_id,
        u.user_id AS student_id,
        u.student_tool_access,
        u.full_name AS student_name,
        u.email AS student_email,
        u.is_active AS student_active,
        COUNT(DISTINCT e.CourseID) AS Courses,
        MIN(e.is_active) AS enrollment_active
    FROM users u
    JOIN roles r ON r.role_id = u.role_id AND r.role_name = 'STUDENT'
    LEFT JOIN enrollments e ON e.student_id = u.user_id
    LEFT JOIN Courses c ON c.CourseID = e.CourseID
";

$where = [];
$params = [];

/**
 * Role Restriction
 */
if ($user['role_name'] === 'MONITOR') {
    $where[] = "e.monitor_id = ?";
    $params[] = $user['user_id'];
}


/**
 * Apply Filters Dynamically
 */
if (!empty($course_id)) {
    
    $where[] = "e.CourseID = ?";
    $params[] = "$course_id";
}


if (!empty($student_name)) {
    
    $where[] = "u.full_name LIKE ?";
    $params[] = "%$student_name%";
}


if (!empty($student_email)) {
    $where[] = "u.email LIKE ?";
    $params[] = "%$student_email%";
}
//echo 'CourseType' . $CourseType . '---';

//print_r($_GET);

if (!empty($CourseType)) {
  // exit();
    $where[] = "c.CourseType = ?";
    $params[] = "$CourseType";
}

if (!empty($CourseTitle)) {
    $where[] = "c.CourseTitle = ?";
    $params[] = "$CourseTitle";
}


if ($is_active === '0' || $is_active === '1') {
    $where[] = "u.is_active = ?";
    $params[] = (int)$is_active;
}
//echo "is active" .  $is_active;
//exit();
/**
 * Add WHERE if conditions exist
 */
if (!empty($where)) {
    $sql .= " WHERE " . implode(" AND ", $where);
}

/**
 * Add Grouping & Order
 */
$sql .= "
    GROUP BY u.user_id, u.full_name, u.email, u.is_active, u.student_tool_access
    ORDER BY u.full_name
";

/**
 * Execute
 */
$stmt = $db->prepare($sql);
$stmt->execute($params);

$students = $stmt->fetchAll();

jsonResponse([
    "count" => count($students),
    "data"  => $students
], 200);

?>
