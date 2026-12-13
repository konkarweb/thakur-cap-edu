# LMS usage deployment

1. Apply `014_lms_usage.sql` to the intended LMS database.
2. Copy `lms_usage.php` to `edu/api/user/lms_usage.php`. The existing PHP router discovers it by filename.
3. Deploy the frontend build. No historical usage is backfilled.

Report dates use Asia/Kolkata. Weeks start on Monday. Dashboard totals include all LMS accounts; the top-user ranking excludes administrators. Student detail reports and the dashboard report are restricted to admins.

Tracking runs on all signed-in dashboard pages, including Trading Ledger and assignment views. Opening pages, scrolling, clicks, keyboard input, and advancing in-LMS media count as activity. The frontend sends a heartbeat after roughly a minute of foreground activity and stops after three minutes without activity. The API credits the current server minute once per account, even if several tabs or devices report it. These are estimated active minutes, not precise session durations, and they do not include time spent in external apps.

To verify on a test database, use a signed-in student account in the foreground for more than a minute, then check **Admin Dashboard → LMS usage** and **Students → student → LMS Usage**. Repeat with two tabs in the same server minute and confirm only one row exists for that account and minute.
