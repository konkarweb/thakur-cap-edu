<?php
const STUDENT_TRADING_LEDGER = 1;
const STUDENT_TASK_SCHEDULER = 2;

function requireStudentTool(array $user, int $tool): void {
    if ($user['role_name'] === 'STUDENT' && !((int)$user['student_tool_access'] & $tool)) {
        jsonResponse(['error' => 'This tool is disabled for your account.'], 403);
    }
}
