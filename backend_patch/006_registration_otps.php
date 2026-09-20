<?php
require_once __DIR__ . '/../../../../xampp/htdocs/edu/api/config/database.php';
$db = Database::connect();
$db->exec("CREATE TABLE IF NOT EXISTS registration_otps (contact_no VARCHAR(20) PRIMARY KEY, otp_hash VARCHAR(255) NOT NULL, expires_at DATETIME NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
echo "registration_otps migration complete\n";
