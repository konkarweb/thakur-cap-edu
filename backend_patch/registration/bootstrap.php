<?php

require_once API_ROOT . '/config/database.php';
require_once API_ROOT . '/utils/Response.php';

function registrationPath(): array {
    $parts = explode('/', trim(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH), '/'));
    $index = array_search('registration', $parts, true);
    return $index === false ? [] : array_slice($parts, $index + 1);
}

function registrationInput(): array {
    return json_decode(file_get_contents('php://input'), true) ?: [];
}

function registrationResponse($data, int $status = 200): void {
    jsonResponse(['Data' => $data], $status);
}

function registrationDb(): PDO {
    return Database::connect();
}

function courseById(int $courseId): ?array {
    $stmt = registrationDb()->prepare('SELECT * FROM Courses WHERE CourseID = ?');
    $stmt->execute([$courseId]);
    return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
}

function offeringRows(?string $courseType = null): array {
    $sql = 'SELECT course_type,title,subtitle,menu_subtitle,overview,highlights_json,sections_json,image_url,show_on_home FROM course_offerings WHERE is_active=1';
    $params = [];
    if ($courseType !== null) { $sql .= ' AND course_type=? LIMIT 1'; $params[] = $courseType; }
    else $sql .= " ORDER BY CAST(SUBSTRING_INDEX(course_type, ' ', -1) AS UNSIGNED), course_type";
    $stmt = registrationDb()->prepare($sql); $stmt->execute($params);
    return array_map(static function ($row) {
        $row['highlights'] = json_decode($row['highlights_json'] ?: '[]', true) ?: [];
        $row['sections'] = json_decode($row['sections_json'] ?: '[]', true) ?: [];
        unset($row['highlights_json'], $row['sections_json']);
        return $row;
    }, $stmt->fetchAll(PDO::FETCH_ASSOC));
}

function saveRegistration(array $payload): array {
    $record = $payload['Data'][0] ?? [];
    $allowed = ['Fname','Mname','Lname','CourceID','CountryCode','ContactNo','AlternateNo','State','City','Pincode','Address','PaymentMode','PaymentStatus','Fees','RegisteredOn','EmailID','TransactionID','OrderID','OTP','Source'];
    $data = array_intersect_key($record, array_flip($allowed));
    if (isset($data['RegisteredOn'])) $data['RegisteredOn'] = substr((string)$data['RegisteredOn'], 0, 20);
    if (empty($data['CourceID']) || empty($data['ContactNo']) || empty($data['EmailID'])) throw new InvalidArgumentException('Course, contact number and email are required');
    $db = registrationDb();
    if (($record['RegID'] ?? 'New') === 'New') {
        $columns = array_keys($data); $marks = array_fill(0, count($columns), '?');
        $stmt = $db->prepare('INSERT INTO Registrations (`'.implode('`,`', $columns).'`) VALUES ('.implode(',', $marks).')');
        $stmt->execute(array_values($data));
        $data['RegID'] = $db->lastInsertId();
        $data['Status'] = 'Success';
        $data['Messages'] = [['Text' => 'Record '.$data['RegID'].' Inserted', 'Status' => 'Success']];
    } else {
        $updates = implode(',', array_map(static fn($key) => "`$key`=?", array_keys($data)));
        $stmt = $db->prepare("UPDATE Registrations SET $updates WHERE RegID=?");
        $stmt->execute([...array_values($data), (int)$record['RegID']]);
        $data['RegID'] = (int)$record['RegID']; $data['Status'] = 'Success';
    }
    return $data;
}

function registrationByTransaction(string $transactionId): ?array {
    $stmt = registrationDb()->prepare('SELECT * FROM Registrations WHERE TransactionID=? ORDER BY RegID DESC LIMIT 1');
    $stmt->execute([$transactionId]); return $stmt->fetch(PDO::FETCH_ASSOC) ?: null;
}

function sendRegistrationMail(array $registration, array $course): void {
    if (empty($registration['EmailID'])) return;
    try {
        require_once API_ROOT . '/vendor/autoload.php';
        require_once API_ROOT . '/config/mail.php';
        $config = smtpConfig(); if (!$config['password']) return;
        $mail = new PHPMailer\PHPMailer\PHPMailer(true);
        $mail->isSMTP(); $mail->Host=$config['host']; $mail->SMTPAuth=true;
        $mail->Username=$config['username']; $mail->Password=$config['password'];
        $mail->SMTPSecure=PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_STARTTLS; $mail->Port=$config['port'];
        $name=trim(($registration['Fname']??'').' '.($registration['Lname']??''));
        $mail->setFrom($config['username'], 'Thakur Capital'); $mail->addAddress($registration['EmailID'], $name);
        $mail->isHTML(true); $mail->Subject='Course Registration Successful';
        $mail->Body='<p>Dear '.htmlspecialchars($name).',</p><p>Your registration for <strong>'.htmlspecialchars($course['CourseTitle']).'</strong> is successful.</p><p>Date: '.htmlspecialchars($course['CourseDate']).'</p><p>Time: '.htmlspecialchars($course['Time']).'</p>';
        $mail->send();
    } catch (Throwable $error) { error_log('Registration mail failed: '.$error->getMessage()); }
}
