# Lecture recording watch time

Apply `009_recording_watch_time.sql` once to the database used by the target API before deploying the PHP files. Then deploy these workspace copies under the API root:

- `admin/`: `update_rec_lecture_prgrs.php`, `email_course_progress.php`
- `data/`: `get_course_recording_dashboard.php`, `get_lec_attends_by_id.php`, `get_lec_attends_by_student_by_course.php`, `dashboard_student.php`, `get_course_performance_summary.php`

Release the updated frontend with the API. The previous player submits position-based updates that the new endpoint rejects.

Existing rows retain their saved resume position and legacy percentage until the first accepted playback samples. Their time is unavailable because it was never recorded. After the first accepted samples, percentage and completion reflect newly tracked coverage. Historical progress snapshots remain as originally recorded.
