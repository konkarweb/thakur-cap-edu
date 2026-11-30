<?php
require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
allowRole($user, ["ADMIN", "STUDENT"]);
require_once API_ROOT . '/utils/StudentToolAccess.php';
requireStudentTool($user, STUDENT_TASK_SCHEDULER);

$db = Database::connect();

function analyticsStudentId($user, $requested) {
    return $user['role_name'] === 'STUDENT' ? (int)$user['user_id'] : (int)$requested;
}
function taskScheduledOn($type, $date) {
    $weekday = (int)date('w', strtotime($date));
    return $type === 'DAILY' || ($type === 'WEEKDAY' && $weekday >= 1 && $weekday <= 5) || ($type === 'WEEKEND' && ($weekday === 0 || $weekday === 6));
}

$studentId = analyticsStudentId($user, $_GET['student_id'] ?? 0);
if ($studentId <= 0) jsonResponse(['data'=>[],'logs'=>[],'summary'=>null], 200);
$from = $_GET['date_from'] ?? date('Y-m-01');
$to = $_GET['date_to'] ?? date('Y-m-d');
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $to) || $from > $to) jsonResponse(['error'=>'Invalid date range'], 400);
$dayCount = (int)((strtotime($to) - strtotime($from)) / 86400) + 1;
if ($dayCount > 400) jsonResponse(['error'=>'Date range cannot exceed 400 days'], 422);

$taskStmt = $db->prepare('SELECT * FROM student_tasks WHERE student_id=? AND created_at<=? ORDER BY sort_order,task_id');
$taskStmt->execute([$studentId, $to.' 23:59:59']);
$tasks = $taskStmt->fetchAll(PDO::FETCH_ASSOC);
$logStmt = $db->prepare('SELECT l.* FROM student_task_logs l JOIN student_tasks t ON t.task_id=l.task_id WHERE l.student_id=? AND l.log_date BETWEEN ? AND ?');
$logStmt->execute([$studentId, $from, $to]);
$logs = $logStmt->fetchAll(PDO::FETCH_ASSOC);
$logMap = [];
foreach ($logs as $log) $logMap[$log['task_id'].'-'.$log['log_date']] = $log['status'];

$totals = ['expected'=>0,'done'=>0,'missed'=>0,'unmarked'=>0,'weighted_expected'=>0,'weighted_done'=>0];
$daily = [];
$taskPerformance = [];
foreach ($tasks as $task) {
    $stats = ['task_id'=>$task['task_id'],'task_name'=>$task['task_name'],'weight'=>(int)$task['weight'],'schedule_type'=>$task['schedule_type'],'expected'=>0,'done'=>0,'missed'=>0,'unmarked'=>0];
    $createdDate = substr($task['created_at'], 0, 10);
    for ($timestamp = strtotime($from); $timestamp <= strtotime($to); $timestamp += 86400) {
        $date = date('Y-m-d', $timestamp);
        if ($date < $createdDate || !taskScheduledOn($task['schedule_type'], $date)) continue;
        $status = $logMap[$task['task_id'].'-'.$date] ?? '';
        if (!isset($daily[$date])) $daily[$date] = ['date'=>$date,'expected'=>0,'done'=>0,'missed'=>0,'unmarked'=>0,'weighted_expected'=>0,'weighted_done'=>0];
        $stats['expected']++; $totals['expected']++; $totals['weighted_expected'] += (int)$task['weight'];
        $daily[$date]['expected']++; $daily[$date]['weighted_expected'] += (int)$task['weight'];
        if ($status === 'DONE') { $stats['done']++; $totals['done']++; $totals['weighted_done'] += (int)$task['weight']; $daily[$date]['done']++; $daily[$date]['weighted_done'] += (int)$task['weight']; }
        elseif ($status === 'MISSED') { $stats['missed']++; $totals['missed']++; $daily[$date]['missed']++; }
        else { $stats['unmarked']++; $totals['unmarked']++; $daily[$date]['unmarked']++; }
    }
    $stats['achievement'] = $stats['expected'] ? round($stats['done'] / $stats['expected'] * 100, 1) : 0;
    $taskPerformance[] = $stats;
}
foreach ($daily as &$day) {
    $day['achievement'] = $day['expected'] ? round($day['done'] / $day['expected'] * 100, 1) : 0;
    $day['weighted_achievement'] = $day['weighted_expected'] ? round($day['weighted_done'] / $day['weighted_expected'] * 100, 1) : 0;
} unset($day);
ksort($daily);
usort($taskPerformance, function($a,$b){ return $b['achievement'] <=> $a['achievement']; });
$totals['achievement'] = $totals['expected'] ? round($totals['done'] / $totals['expected'] * 100, 1) : 0;
$totals['weighted_achievement'] = $totals['weighted_expected'] ? round($totals['weighted_done'] / $totals['weighted_expected'] * 100, 1) : 0;
$totals['scheduled_days'] = count($daily);
jsonResponse(['data'=>$tasks,'logs'=>$logs,'summary'=>array_merge($totals,['daily'=>array_values($daily),'task_performance'=>$taskPerformance,'date_from'=>$from,'date_to'=>$to])], 200);
?>
