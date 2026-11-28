-- Data changes applied to the running database by `make update-data`.
-- The file runs every time that target is used, so write statements that are safe to repeat.

-- Cancel scheduled or in-progress sessions that ended before now. These were never completed in the UI.
-- Already completed and cancelled sessions are left as they are. Uses the database server's clock and time zone.
UPDATE session_details
SET status = 'cancelled'
WHERE status IN ('scheduled', 'in-progress')
  AND TIMESTAMP(session_date, end_time) < NOW();
