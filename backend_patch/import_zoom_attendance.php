<?php

require_once API_ROOT . "/config/auth.php";
require_once API_ROOT . "/middlewares/RoleMiddleware.php";
require_once API_ROOT . "/utils/Response.php";
require_once API_ROOT . "/config/database.php";
require_once API_ROOT . "/utils/ProgressSnapshot.php";

$user = authenticate();
allowRole($user, ["ADMIN", "MONITOR"]);

$lectureId = isset($_POST['lecture_id']) ? (int)$_POST['lecture_id'] : 0;
$lectureDuration = isset($_POST['lecture_duration_minutes']) ? (float)$_POST['lecture_duration_minutes'] : 0;
$threshold = 70.0;

if ($lectureId <= 0) jsonResponse(["error" => "lecture_id is required"], 400);
if ($lectureDuration <= 0) jsonResponse(["error" => "Total lecture duration must be greater than zero"], 400);
if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    jsonResponse(["error" => "A valid Zoom CSV file is required"], 400);
}

$extension = strtolower(pathinfo($_FILES['file']['name'], PATHINFO_EXTENSION));
if ($extension !== 'csv') jsonResponse(["error" => "Please upload the Zoom report as a CSV file"], 400);

function normalizeHeader($value) {
    $value = preg_replace('/^\xEF\xBB\xBF/', '', trim((string)$value));
    return trim(strtolower(preg_replace('/[^a-z0-9]+/i', '_', $value)), '_');
}

function normalizeName($value) {
    $value = trim((string)$value);
    // Zoom may append device/status text to a display name. It is not part of
    // the student's name and reduces the quality of a fuzzy comparison.
    $value = preg_replace('/\s*[\(\[][^\)\]]*[\)\]]\s*/u', ' ', $value);
    if (function_exists('iconv')) {
        $ascii = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $value);
        if ($ascii !== false) $value = $ascii;
    }
    $value = strtolower(trim(preg_replace('/\s+/', ' ', $value)));
    $value = preg_replace('/[^a-z0-9 ]/i', ' ', $value);
    $value = preg_replace('/\b(?:ji|sir|mam|maam|madam)\b/i', ' ', $value);
    return trim(preg_replace('/\s+/', ' ', $value));
}

function fuzzyNameScore($firstName, $secondName) {
    $first = normalizeName($firstName);
    $second = normalizeName($secondName);
    if ($first === '' || $second === '') return 0.0;
    if ($first === $second) return 100.0;

    $maxLength = max(strlen($first), strlen($second));
    $levenshteinScore = $maxLength > 0
        ? (1 - (levenshtein($first, $second) / $maxLength)) * 100
        : 0;
    similar_text($first, $second, $similarTextScore);

    $firstTokens = array_values(array_unique(array_filter(explode(' ', $first), fn($token) => strlen($token) >= 2)));
    $secondTokens = array_values(array_unique(array_filter(explode(' ', $second), fn($token) => strlen($token) >= 2)));
    $commonTokens = count(array_intersect($firstTokens, $secondTokens));
    $tokenScore = max(count($firstTokens), count($secondTokens)) > 0
        ? ($commonTokens / max(count($firstTokens), count($secondTokens))) * 100
        : 0;

    // A Zoom display name is often just the student's first name. Allow this
    // only as a candidate; the ambiguity/margin check below still protects it.
    $shortTokens = count($firstTokens) <= count($secondTokens) ? $firstTokens : $secondTokens;
    $longTokens = count($firstTokens) <= count($secondTokens) ? $secondTokens : $firstTokens;
    $contained = count($shortTokens) > 0 && count(array_intersect($shortTokens, $longTokens)) === count($shortTokens);
    $containmentScore = $contained && strlen(implode('', $shortTokens)) >= 4 ? 90.0 : 0.0;

    return round(max($levenshteinScore, $similarTextScore, $tokenScore, $containmentScore), 1);
}

function bestFuzzyParticipant($studentId, $studentName, array $nameParticipants, array $students) {
    $candidates = [];
    foreach ($nameParticipants as $normalizedName => $participant) {
        $score = fuzzyNameScore($studentName, $normalizedName);
        if ($score > 0) $candidates[] = ['participant' => $participant, 'score' => $score];
    }
    usort($candidates, fn($a, $b) => $b['score'] <=> $a['score']);
    if (!$candidates || $candidates[0]['score'] < 82.0) return ['participant' => null, 'score' => null, 'ambiguous' => false];

    $best = $candidates[0];
    $secondScore = isset($candidates[1]) ? $candidates[1]['score'] : 0.0;
    // Do not auto-match when two enrolled-looking names are almost equally close.
    if ($secondScore >= 82.0 && ($best['score'] - $secondScore) < 8.0) {
        return ['participant' => null, 'score' => $best['score'], 'ambiguous' => true];
    }

    // A single short Zoom name (for example "Ajay") must not be assigned to
    // more than one enrolled student who shares that first name.
    $bestParticipantName = $best['participant']['name'];
    foreach ($students as $otherStudent) {
        if ((int)$otherStudent['student_id'] === (int)$studentId) continue;
        $otherScore = fuzzyNameScore($otherStudent['student_name'], $bestParticipantName);
        if ($otherScore >= 82.0 && ($best['score'] - $otherScore) < 8.0) {
            return ['participant' => null, 'score' => $best['score'], 'ambiguous' => true];
        }
    }
    return ['participant' => $best['participant'], 'score' => $best['score'], 'ambiguous' => false];
}

function firstValue(array $row, array $keys) {
    foreach ($keys as $key) {
        if (isset($row[$key]) && trim((string)$row[$key]) !== '') return trim((string)$row[$key]);
    }
    return '';
}

function durationMinutes(array $row) {
    $raw = firstValue($row, ['duration_minutes', 'total_duration_minutes', 'duration_min', 'duration']);
    if ($raw !== '') {
        if (is_numeric($raw)) return max(0, (float)$raw);
        if (preg_match('/^(\d+):(\d{2})(?::(\d{2}))?$/', $raw, $parts)) {
            return isset($parts[3])
                ? ((int)$parts[1] * 60) + (int)$parts[2] + ((int)$parts[3] / 60)
                : (int)$parts[1] + ((int)$parts[2] / 60);
        }
        if (preg_match('/([\d.]+)\s*(?:min|minute)/i', $raw, $parts)) return (float)$parts[1];
    }

    $joined = firstValue($row, ['join_time', 'joined_time', 'join']);
    $left = firstValue($row, ['leave_time', 'left_time', 'leave']);
    $joinTime = $joined !== '' ? strtotime($joined) : false;
    $leaveTime = $left !== '' ? strtotime($left) : false;
    return ($joinTime !== false && $leaveTime !== false && $leaveTime > $joinTime)
        ? ($leaveTime - $joinTime) / 60
        : 0;
}

$handle = fopen($_FILES['file']['tmp_name'], 'r');
if (!$handle) jsonResponse(["error" => "Unable to read uploaded CSV"], 400);
$rawHeaders = fgetcsv($handle);
if (!$rawHeaders) jsonResponse(["error" => "The uploaded CSV is empty"], 400);
$headers = array_map('normalizeHeader', $rawHeaders);

$participants = [];
$invalidRows = 0;
while (($values = fgetcsv($handle)) !== false) {
    if (!array_filter($values, fn($value) => trim((string)$value) !== '')) continue;
    $values = array_pad($values, count($headers), '');
    $row = array_combine($headers, array_slice($values, 0, count($headers)));
    if (!$row) { $invalidRows++; continue; }

    $name = firstValue($row, ['name_original_name', 'original_name', 'participant_name', 'display_name', 'name']);
    $email = strtolower(firstValue($row, ['user_email', 'email_address', 'email']));
    $minutes = durationMinutes($row);
    if ($name === '' && $email === '') { $invalidRows++; continue; }

    $key = $email !== '' ? 'email:' . $email : 'name:' . normalizeName($name);
    if (!isset($participants[$key])) $participants[$key] = ['name' => $name, 'email' => $email, 'minutes' => 0];
    $participants[$key]['minutes'] += $minutes;
}
fclose($handle);

$db = Database::connect();
$lectureStmt = $db->prepare("SELECT lecture_id, CourseID, lecture_title FROM lectures WHERE lecture_id = ?");
$lectureStmt->execute([$lectureId]);
$lecture = $lectureStmt->fetch(PDO::FETCH_ASSOC);
if (!$lecture) jsonResponse(["error" => "Lecture not found"], 404);
$courseId = (int)$lecture['CourseID'];

$studentSql = "SELECT vse.student_id, vse.student_name, vse.student_email
    FROM vw_students_enrollments vse
    INNER JOIN enrollments enrollment ON enrollment.enrollment_id = vse.enrollment_id
    WHERE vse.CourseID = ? AND vse.student_active = 1 AND enrollment.is_active = 1";
$studentParams = [$courseId];
if ($user['role_name'] === 'MONITOR') {
    $studentSql .= " AND vse.monitor_id = ?";
    $studentParams[] = (int)$user['user_id'];
}
$studentSql .= " GROUP BY vse.student_id, vse.student_name, vse.student_email ORDER BY vse.student_name";
$studentStmt = $db->prepare($studentSql);
$studentStmt->execute($studentParams);
$students = $studentStmt->fetchAll(PDO::FETCH_ASSOC);
if (!$students) jsonResponse(["error" => "No students are enrolled in this course"], 404);

$emailParticipants = [];
$nameParticipants = [];
foreach ($participants as $participant) {
    if ($participant['email'] !== '') $emailParticipants[strtolower($participant['email'])] = $participant;
    $normalized = normalizeName($participant['name']);
    if ($normalized !== '') {
        if (!isset($nameParticipants[$normalized])) $nameParticipants[$normalized] = $participant;
        else $nameParticipants[$normalized]['minutes'] += $participant['minutes'];
    }
}

$present = 0;
$absent = 0;
$matchedByEmail = 0;
$matchedByExactName = 0;
$matchedByFuzzyName = 0;
$ambiguousNames = 0;
$results = [];

try {
    $db->beginTransaction();
    $attendanceStmt = $db->prepare("SELECT attendance_id FROM attendance WHERE lecture_id = ? AND student_id = ? LIMIT 1");
    $insertStmt = $db->prepare("INSERT INTO attendance (lecture_id, student_id, status, marked_by, marked_on, rec_last_watched_second, rec_watched_percent, rec_is_completed) VALUES (?, ?, ?, ?, NOW(), 0, 0, 0)");
    $updateStmt = $db->prepare("UPDATE attendance SET status = ?, marked_by = ?, marked_on = NOW() WHERE attendance_id = ?");

    foreach ($students as $student) {
        $participant = null;
        $matchedBy = null;
        $matchConfidence = null;
        $matchWarning = null;
        $email = strtolower(trim((string)$student['student_email']));
        $name = normalizeName($student['student_name']);

        if ($email !== '' && isset($emailParticipants[$email])) {
            $participant = $emailParticipants[$email];
            $matchedBy = 'Email';
            $matchConfidence = 100.0;
            $matchedByEmail++;
        } elseif ($name !== '' && isset($nameParticipants[$name])) {
            $participant = $nameParticipants[$name];
            $matchedBy = 'Exact name';
            $matchConfidence = 100.0;
            $matchedByExactName++;
        } elseif ($name !== '') {
            $fuzzyMatch = bestFuzzyParticipant($student['student_id'], $name, $nameParticipants, $students);
            if ($fuzzyMatch['participant']) {
                $participant = $fuzzyMatch['participant'];
                $matchedBy = 'Fuzzy name';
                $matchConfidence = $fuzzyMatch['score'];
                $matchedByFuzzyName++;
            } elseif ($fuzzyMatch['ambiguous']) {
                $matchWarning = 'Ambiguous name - not matched automatically';
                $matchConfidence = $fuzzyMatch['score'];
                $ambiguousNames++;
            }
        }

        $minutes = $participant ? min($lectureDuration, (float)$participant['minutes']) : 0;
        $percentage = round(($minutes / $lectureDuration) * 100, 1);
        $status = $participant && $percentage >= $threshold ? 'PRESENT' : 'ABSENT';
        $status === 'PRESENT' ? $present++ : $absent++;

        $attendanceStmt->execute([$lectureId, $student['student_id']]);
        $attendanceId = $attendanceStmt->fetchColumn();
        if ($attendanceId) $updateStmt->execute([$status, $user['user_id'], $attendanceId]);
        else $insertStmt->execute([$lectureId, $student['student_id'], $status, $user['user_id']]);

        $results[] = [
            'student_id' => $student['student_id'],
            'student_name' => $student['student_name'],
            'student_email' => $student['student_email'],
            'matched_by' => $matchedBy,
            'matched_participant_name' => $participant ? $participant['name'] : null,
            'match_confidence' => $matchConfidence,
            'match_warning' => $matchWarning,
            'attended_minutes' => round($minutes, 1),
            'attendance_percent' => $percentage,
            'status' => $status,
        ];
    }
    $db->commit();
} catch (Throwable $error) {
    if ($db->inTransaction()) $db->rollBack();
    error_log('Zoom attendance import failed: ' . $error->getMessage());
    jsonResponse(["error" => "Attendance import failed"], 500);
}

try {
    foreach ($students as $student) recordProgressSnapshot($db, (int)$student['student_id'], $courseId);
} catch (Throwable $error) {
    error_log('Attendance saved but progress snapshot failed: ' . $error->getMessage());
}

jsonResponse([
    'message' => 'Zoom attendance imported successfully',
    'lecture_id' => $lectureId,
    'lecture_duration_minutes' => $lectureDuration,
    'threshold_percent' => $threshold,
    'summary' => [
        'students' => count($students),
        'present' => $present,
        'absent' => $absent,
        'matched_by_email' => $matchedByEmail,
        'matched_by_exact_name' => $matchedByExactName,
        'matched_by_fuzzy_name' => $matchedByFuzzyName,
        'matched_by_name' => $matchedByExactName + $matchedByFuzzyName,
        'ambiguous_names' => $ambiguousNames,
        'unmatched_students' => count($students) - $matchedByEmail - $matchedByExactName - $matchedByFuzzyName,
        'invalid_csv_rows' => $invalidRows,
    ],
    'results' => $results,
], 200);

?>
