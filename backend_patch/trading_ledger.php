<?php
require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";

$user = authenticate();
allowRole($user, ["ADMIN", "STUDENT"]);
require_once API_ROOT . '/utils/StudentToolAccess.php';
requireStudentTool($user, STUDENT_TRADING_LEDGER);

$db = Database::connect();
$method = $_SERVER['REQUEST_METHOD'];
$payload = json_decode(file_get_contents('php://input'), true) ?: [];

function tradingScope($user, $requestedId) {
    if ($user['role_name'] === 'STUDENT') return (int)$user['user_id'];
    return (int)$requestedId;
}
function canAccessTradingStudent($db, $user, $studentId) {
    if ($studentId <= 0 || $user['role_name'] === 'ADMIN' || ($user['role_name'] === 'STUDENT' && (int)$user['user_id'] === $studentId)) return true;
    if ($user['role_name'] === 'MONITOR') {
        $check = $db->prepare("SELECT 1 FROM enrollments WHERE student_id=? AND monitor_id=? LIMIT 1");
        $check->execute([$studentId, $user['user_id']]);
        return (bool)$check->fetchColumn();
    }
    return false;
}

if ($method === 'GET') {
    if (($_GET['view'] ?? '') === 'students') {
        if ($user['role_name'] !== 'ADMIN') jsonResponse(['error'=>'Access denied'], 403);
        $students = $db->query("SELECT u.user_id AS student_id, u.full_name AS student_name, u.email AS student_email
            FROM users u WHERE EXISTS (SELECT 1 FROM student_trades t WHERE t.student_id = u.user_id)
            ORDER BY u.full_name, u.email, u.user_id")->fetchAll(PDO::FETCH_ASSOC);
        jsonResponse(['data'=>$students], 200);
    }
    $studentId = tradingScope($user, $_GET['student_id'] ?? 0);
    if (!canAccessTradingStudent($db, $user, $studentId)) jsonResponse(['error'=>'Access denied'], 403);
    $where = [];
    $params = [];
    if ($studentId > 0) { $where[] = 't.student_id=?'; $params[] = $studentId; }
    elseif ($user['role_name'] === 'MONITOR') { $where[] = 'EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id=t.student_id AND e.monitor_id=?)'; $params[] = $user['user_id']; }
    if (!empty($_GET['date_from'])) { $where[]='t.trade_date>=?'; $params[]=$_GET['date_from']; }
    if (!empty($_GET['date_to'])) { $where[]='t.trade_date<=?'; $params[]=$_GET['date_to']; }
    if (!empty($_GET['search'])) { $where[]='(t.script_name LIKE ? OR t.setup_name LIKE ? OR t.trade_logic LIKE ?)'; $q='%'.$_GET['search'].'%'; array_push($params,$q,$q,$q); }
    $sql = "SELECT t.*,u.full_name student_name,u.email student_email FROM student_trades t JOIN users u ON u.user_id=t.student_id" . ($where ? ' WHERE '.implode(' AND ',$where) : '') . ' ORDER BY t.trade_date DESC,t.trade_time DESC,t.trade_id DESC';
    $stmt=$db->prepare($sql); $stmt->execute($params); $rows=$stmt->fetchAll(PDO::FETCH_ASSOC);
    $total=count($rows); $scored=0; $wins=0; $losses=0; $pnl=0; $best=null; $worst=null; $rules=0; $calm=0; $mindsetCount=0; $weekly=[]; $scripts=[];
    foreach($rows as &$row){
        $gross = $row['gross_pnl'];
        if ($gross === null && $row['actual_entry'] > 0 && $row['actual_exit'] > 0 && $row['quantity'] > 0
            && in_array($row['trade_direction'], ['BUY', 'SELL'], true)) {
            $gross = round(($row['actual_exit'] - $row['actual_entry']) * $row['quantity']
                * ($row['trade_direction'] === 'SELL' ? -1 : 1), 2);
        }
        $row['gross_pnl'] = $gross;
        if ($gross === null) continue;
        $scored++;
        $value = (float)$gross;
        $pnl += $value;
        if ($value > 0) $wins++;
        elseif ($value < 0) $losses++;
        $best=$best===null?$value:max($best,$value); $worst=$worst===null?$value:min($worst,$value); if((int)$row['rules_followed']===1)$rules++;
        if($row['calm_score']!==null){$calm+=(float)$row['calm_score'];$mindsetCount++;}
        $week=date('o-\WW',strtotime($row['trade_date'])); if(!isset($weekly[$week]))$weekly[$week]=['label'=>$week,'trades'=>0,'wins'=>0,'pnl'=>0]; $weekly[$week]['trades']++;$weekly[$week]['pnl']+=$value;if($value>0)$weekly[$week]['wins']++;
        $script=$row['script_name'];if(!isset($scripts[$script]))$scripts[$script]=['script'=>$script,'trades'=>0,'wins'=>0,'pnl'=>0];$scripts[$script]['trades']++;$scripts[$script]['pnl']+=$value;if($value>0)$scripts[$script]['wins']++;
        $row['mindset_score']=round((float)$row['calm_score']-(((float)$row['greedy_score']+(float)$row['fearful_score']+(float)$row['overconfident_score'])/3),1);
    }
    unset($row);
    foreach($weekly as &$w)$w['win_rate']=$w['trades']?round($w['wins']/$w['trades']*100,1):0; unset($w);
    foreach($scripts as &$s)$s['win_rate']=$s['trades']?round($s['wins']/$s['trades']*100,1):0; unset($s);
    jsonResponse(['data'=>$rows,'summary'=>['total_trades'=>$total,'wins'=>$wins,'losses'=>$losses,'win_rate'=>$scored?round($wins/$scored*100,1):0,'total_pnl'=>round($pnl,2),'average_pnl'=>$scored?round($pnl/$scored,2):0,'best_trade'=>$best??0,'worst_trade'=>$worst??0,'rules_followed'=>$rules,'average_calm'=>$mindsetCount?round($calm/$mindsetCount,1):0],'weekly'=>array_values($weekly),'scripts'=>array_values($scripts)],200);
}

if ($method === 'POST') {
    $studentId=tradingScope($user,$payload['student_id']??0); if(!canAccessTradingStudent($db,$user,$studentId))jsonResponse(['error'=>'Access denied'],403);
    if($studentId<=0||empty($payload['trade_date'])||trim($payload['script_name']??'')==='')jsonResponse(['error'=>'Trade date and script are required'],400);
    $direction = $payload['trade_direction'] ?? '';
    if (!in_array($direction, ['BUY', 'SELL'], true)) jsonResponse(['error' => 'Select a trade direction.'], 422);
    foreach (['actual_entry', 'actual_exit', 'quantity'] as $field) {
        $value = $payload[$field] ?? null;
        if (!is_numeric($value) || !is_finite((float)$value) || (float)$value <= 0) {
            jsonResponse(['error' => 'Entry, exit and quantity must be positive numbers.'], 422);
        }
    }
    $payload['gross_pnl'] = round(($payload['actual_exit'] - $payload['actual_entry'])
        * $payload['quantity'] * ($direction === 'SELL' ? -1 : 1), 2);
    $payload['pnl'] = $payload['gross_pnl'];
    if (empty($payload['trade_time'])) $payload['trade_time'] = null;
    foreach (['stop_loss', 'target_price'] as $field) {
        $value = $payload[$field] ?? null;
        if ($value === null || $value === '') {
            $payload[$field] = null;
        } elseif (!is_numeric($value) || !is_finite((float)$value) || (float)$value <= 0) {
            jsonResponse(['error' => 'Stop Loss and Target must be positive numbers when provided.'], 422);
        }
    }
    $payload['risk_reward'] = null;
    if ($payload['stop_loss'] !== null && $payload['target_price'] !== null) {
        $side = $direction === 'SELL' ? -1 : 1;
        $risk = ($payload['actual_entry'] - $payload['stop_loss']) * $side;
        $reward = ($payload['target_price'] - $payload['actual_entry']) * $side;
        if ($risk > 0 && $reward > 0) {
            $ratio = number_format($reward / $risk, 2, '.', '');
            if (strlen($ratio) <= 28) $payload['risk_reward'] = '1:' . $ratio;
        }
    }
    foreach(['calm_score','greedy_score','fearful_score','overconfident_score'] as $score){if(isset($payload[$score])&&($payload[$score]<1||$payload[$score]>10))jsonResponse(['error'=>'Mindset scores must be between 1 and 10'],400);}
    $fields=['student_id','trade_date','trade_time','quantity','script_name','setup_name','planned_entry','stop_loss','target_price','trade_logic','risk_reward','position_size','actual_entry','actual_exit','gross_pnl','trade_direction','timing_status','target_hit','stop_loss_hit','exit_type','pnl','rules_followed','rule_break','feeling','emotion','calm_score','greedy_score','fearful_score','overconfident_score','notes'];
    $values=[];foreach($fields as $f)$values[]=$f==='student_id'?$studentId:($payload[$f]??null);
    $id=(int)($payload['trade_id']??0);
    if($id>0){$check=$db->prepare('SELECT student_id FROM student_trades WHERE trade_id=?');$check->execute([$id]);$owner=(int)$check->fetchColumn();if(!$owner||!canAccessTradingStudent($db,$user,$owner))jsonResponse(['error'=>'Trade not found'],404);$sets=array_map(fn($f)=>"$f=?",array_slice($fields,1));$stmt=$db->prepare('UPDATE student_trades SET '.implode(',',$sets).' WHERE trade_id=?');$stmt->execute(array_merge(array_slice($values,1),[$id]));}
    else{$stmt=$db->prepare('INSERT INTO student_trades('.implode(',',$fields).') VALUES('.implode(',',array_fill(0,count($fields),'?')).')');$stmt->execute($values);$id=(int)$db->lastInsertId();}
    jsonResponse(['message'=>'Trade saved successfully','trade_id'=>$id],200);
}

if ($method === 'DELETE') {
    $id=(int)($_GET['trade_id']??0);$stmt=$db->prepare('SELECT student_id FROM student_trades WHERE trade_id=?');$stmt->execute([$id]);$owner=(int)$stmt->fetchColumn();if(!$owner||!canAccessTradingStudent($db,$user,$owner))jsonResponse(['error'=>'Trade not found'],404);$db->prepare('DELETE FROM student_trades WHERE trade_id=?')->execute([$id]);jsonResponse(['message'=>'Trade deleted'],200);
}
jsonResponse(['error'=>'Method not allowed'],405);
?>
