-- Run once before deploying user/lms_usage.php.
CREATE TABLE IF NOT EXISTS lms_usage_minutes (
    user_id BIGINT UNSIGNED NOT NULL,
    minute_start INT UNSIGNED NOT NULL COMMENT 'UTC Unix timestamp rounded down to a minute',
    PRIMARY KEY (user_id, minute_start),
    KEY lms_usage_by_minute (minute_start, user_id)
) ENGINE=InnoDB;
