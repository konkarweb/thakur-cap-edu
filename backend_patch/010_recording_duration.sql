ALTER TABLE lectures
    ADD COLUMN recording_duration_seconds INT UNSIGNED NULL,
    ADD COLUMN recording_duration_video_hash CHAR(64) NULL;
