-- Run by make update-data. Every part is safe to repeat: faculty rows are skipped if they exist,
-- and the schedule adds nothing when sessions already exist in its date range.

-- Students no longer need to change a temporary password before using the app.
UPDATE users
SET must_change_password = FALSE, temp_password_expires_at = NULL
WHERE role = 'student';

-- One-time schedule for September 2026 to May 2027, Monday to Friday, three sessions a day.
-- Exam windows (Oct 12-16 and Nov 30 - Dec 4) get exam sessions only; no simulation sessions.

INSERT INTO users (user_id, auth_user_id, name, email, role, department) VALUES
('FAC00001', 'seed-fac-00001', 'Seed Faculty 01', 'seed.faculty01@cis602.edu', 'faculty', 'Nursing'),
('FAC00002', 'seed-fac-00002', 'Seed Faculty 02', 'seed.faculty02@cis602.edu', 'faculty', 'Nursing'),
('FAC00003', 'seed-fac-00003', 'Seed Faculty 03', 'seed.faculty03@cis602.edu', 'faculty', 'Nursing'),
('FAC00004', 'seed-fac-00004', 'Seed Faculty 04', 'seed.faculty04@cis602.edu', 'faculty', 'Nursing'),
('FAC00005', 'seed-fac-00005', 'Seed Faculty 05', 'seed.faculty05@cis602.edu', 'faculty', 'Nursing'),
('FAC00006', 'seed-fac-00006', 'Seed Faculty 06', 'seed.faculty06@cis602.edu', 'faculty', 'Nursing'),
('FAC00007', 'seed-fac-00007', 'Seed Faculty 07', 'seed.faculty07@cis602.edu', 'faculty', 'Nursing'),
('FAC00008', 'seed-fac-00008', 'Seed Faculty 08', 'seed.faculty08@cis602.edu', 'faculty', 'Nursing'),
('FAC00009', 'seed-fac-00009', 'Seed Faculty 09', 'seed.faculty09@cis602.edu', 'faculty', 'Nursing'),
('FAC00010', 'seed-fac-00010', 'Seed Faculty 10', 'seed.faculty10@cis602.edu', 'faculty', 'Nursing')
ON DUPLICATE KEY UPDATE user_id = user_id;

-- Replaces the placeholder names and emails from the insert above; safe to repeat.
UPDATE users
SET name = CASE user_id
        WHEN 'FAC00001' THEN 'Karen Olson'
        WHEN 'FAC00002' THEN 'Michael Brandt'
        WHEN 'FAC00003' THEN 'Linda Hartwell'
        WHEN 'FAC00004' THEN 'David Okafor'
        WHEN 'FAC00005' THEN 'Susan Reyes'
        WHEN 'FAC00006' THEN 'James Lindqvist'
        WHEN 'FAC00007' THEN 'Maria Gutierrez'
        WHEN 'FAC00008' THEN 'Robert Nyhus'
        WHEN 'FAC00009' THEN 'Angela Pham'
        WHEN 'FAC00010' THEN 'Thomas Keller'
    END,
    email = CASE user_id
        WHEN 'FAC00001' THEN 'karen.olson@cis602.edu'
        WHEN 'FAC00002' THEN 'michael.brandt@cis602.edu'
        WHEN 'FAC00003' THEN 'linda.hartwell@cis602.edu'
        WHEN 'FAC00004' THEN 'david.okafor@cis602.edu'
        WHEN 'FAC00005' THEN 'susan.reyes@cis602.edu'
        WHEN 'FAC00006' THEN 'james.lindqvist@cis602.edu'
        WHEN 'FAC00007' THEN 'maria.gutierrez@cis602.edu'
        WHEN 'FAC00008' THEN 'robert.nyhus@cis602.edu'
        WHEN 'FAC00009' THEN 'angela.pham@cis602.edu'
        WHEN 'FAC00010' THEN 'thomas.keller@cis602.edu'
    END
WHERE user_id IN ('FAC00001','FAC00002','FAC00003','FAC00004','FAC00005','FAC00006','FAC00007','FAC00008','FAC00009','FAC00010');

DROP TEMPORARY TABLE IF EXISTS seed_plan;
CREATE TEMPORARY TABLE seed_plan (
    session_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    session_id INT NOT NULL,
    user_id CHAR(8) NOT NULL,
    max_students INT NOT NULL,
    room_id INT NOT NULL,
    room_purpose VARCHAR(30) NOT NULL
);

-- Each slot gets the next template in turn, and the instructors rotate through the ten seed faculty.
INSERT INTO seed_plan (session_date, start_time, end_time, session_id, user_id, max_students, room_id, room_purpose)
WITH RECURSIVE days AS (
    SELECT DATE('2026-09-01') AS d
    UNION ALL
    SELECT d + INTERVAL 1 DAY FROM days WHERE d < '2027-05-31'
),
slots AS (
    SELECT 1 AS slot_no, TIME '09:00:00' AS start_time, TIME '11:00:00' AS end_time
    UNION ALL SELECT 2, TIME '12:00:00', TIME '14:00:00'
    UNION ALL SELECT 3, TIME '15:00:00', TIME '17:00:00'
),
plan AS (
    SELECT d.d AS session_date, s.start_time, s.end_time,
           ROW_NUMBER() OVER (ORDER BY d.d, s.slot_no) AS n,
           CASE WHEN d.d BETWEEN '2026-10-12' AND '2026-10-16'
                  OR d.d BETWEEN '2026-11-30' AND '2026-12-04' THEN 1 ELSE 0 END AS is_exam
    FROM days d
    CROSS JOIN slots s
    WHERE DAYOFWEEK(d.d) BETWEEN 2 AND 6
),
tmpl AS (
    SELECT session_id, recommended_max_students, required_room_types,
           CASE WHEN category = 'Exam Session' THEN 1 ELSE 0 END AS is_exam,
           ROW_NUMBER() OVER (PARTITION BY category = 'Exam Session' ORDER BY session_id) AS tn,
           COUNT(*) OVER (PARTITION BY category = 'Exam Session') AS tot
    FROM sessions
    WHERE category = 'Exam Session' OR faculty_schedulable = TRUE
),
fac AS (
    SELECT user_id,
           ROW_NUMBER() OVER (ORDER BY user_id) AS fn,
           COUNT(*) OVER () AS tot
    FROM users
    WHERE auth_user_id LIKE 'seed-fac-%'
)
SELECT p.session_date, p.start_time, p.end_time, t.session_id, f.user_id, t.recommended_max_students,
       (SELECT MIN(r.room_id) FROM rooms r WHERE r.room_type = t.required_room_types),
       t.required_room_types
FROM plan p
JOIN tmpl t ON t.is_exam = p.is_exam AND t.tn = ((p.n - 1) MOD t.tot) + 1
JOIN fac f ON f.fn = ((p.n - 1) MOD f.tot) + 1
WHERE NOT EXISTS (
    SELECT 1 FROM session_details WHERE session_date BETWEEN '2026-09-01' AND '2027-05-31'
);

INSERT INTO session_details (session_id, session_date, start_time, end_time, user_id, max_students)
SELECT session_id, session_date, start_time, end_time, user_id, max_students
FROM seed_plan
ORDER BY session_date, start_time;

INSERT INTO session_detail_rooms (session_detail_id, room_id, room_purpose)
SELECT sd.session_detail_id, p.room_id, p.room_purpose
FROM seed_plan p
JOIN session_details sd
  ON sd.session_id = p.session_id
 AND sd.session_date = p.session_date
 AND sd.start_time = p.start_time
 AND sd.user_id = p.user_id;

DROP TEMPORARY TABLE seed_plan;

-- Sessions before 2026-11-28: every fifth one is cancelled, the rest are completed.
UPDATE session_details
SET status = IF(session_detail_id % 5 = 0, 'cancelled', 'completed')
WHERE status = 'scheduled' AND session_date < '2026-11-28';

-- Student IDs are not contiguous (NUR00230 to NUR99994), so students are ranked into a temporary table.
-- MySQL error 1137 forbids reading the same temporary table twice in one statement, so the count
-- goes into a variable first and the enrollment insert reads the table once.
DROP TEMPORARY TABLE IF EXISTS student_pool;
CREATE TEMPORARY TABLE student_pool (
    rn INT NOT NULL PRIMARY KEY,
    user_id CHAR(8) NOT NULL
);
INSERT INTO student_pool (rn, user_id)
SELECT ROW_NUMBER() OVER (ORDER BY user_id) - 1, user_id
FROM users
WHERE role = 'student';
SET @pool_n = (SELECT COUNT(*) FROM student_pool);

-- Six students per completed session, picked by a rotating offset so the groups differ.
INSERT IGNORE INTO session_enrollments (session_detail_id, user_id)
SELECT sd.session_detail_id, sp.user_id
FROM session_details sd
CROSS JOIN (SELECT 0 AS j UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3
            UNION ALL SELECT 4 UNION ALL SELECT 5) p
JOIN student_pool sp ON sp.rn = MOD(sd.session_detail_id * 7 + p.j, @pool_n)
WHERE sd.status = 'completed' AND sd.session_date < '2026-11-28';

DROP TEMPORARY TABLE student_pool;

-- Attendance: about one in ten enrolled students is absent.
UPDATE session_enrollments e
JOIN session_details sd ON sd.session_detail_id = e.session_detail_id
SET e.attendance = IF(e.enrollment_id % 10 = 0, 'absent', 'present')
WHERE sd.status = 'completed' AND sd.session_date < '2026-11-28' AND e.attendance IS NULL;

-- Feedback from about 80% of the students who attended.
INSERT INTO session_feedback (enrollment_id, rating, comments)
SELECT e.enrollment_id,
       3 + MOD(e.enrollment_id, 3),
       ELT(1 + MOD(e.enrollment_id, 4),
           'Clear walkthrough and good pacing.',
           'Would like more time on the airway scenario.',
           'The debrief afterwards was helpful.',
           'The manikin setup felt realistic.')
FROM session_enrollments e
WHERE e.attendance = 'present'
  AND e.enrollment_id % 5 <> 0
  AND NOT EXISTS (SELECT 1 FROM session_feedback f WHERE f.enrollment_id = e.enrollment_id);

UPDATE session_enrollments e
JOIN session_feedback f ON f.enrollment_id = e.enrollment_id
SET e.feedback_submitted = TRUE
WHERE e.feedback_submitted = FALSE;
