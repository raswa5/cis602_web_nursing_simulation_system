-- Run by make update-data. Seeds equipment and past VR sessions; the tables must already exist (see database/create.sql).

INSERT IGNORE INTO equipment (name, equipment_type, location) VALUES
    ('SimMan15', 'manikin', 'Moulage Room'),
    ('SimMan16', 'manikin', 'Moulage Room'),
    ('SimMan17', 'manikin', 'Moulage Room'),
    ('SimMan22', 'manikin', 'Moulage Room'),
    ('NursingAnnNancy', 'manikin', 'Moulage Room'),
    ('NursingAnnMancy', 'manikin', 'Moulage Room'),
    ('SimBaby', 'manikin', 'Moulage Room'),
    ('Adult Hal', 'manikin', 'Moulage Room'),
    ('Pediatric Hal', 'manikin', 'Moulage Room'),
    ('Victoria', 'manikin', 'Moulage Room'),
    ('SuperTory', 'manikin', 'Moulage Room'),
    ('NewBorn', 'manikin', 'Moulage Room');

-- Sets the location on manikins that have none yet; rows with a location are left alone.
UPDATE equipment SET location = 'Moulage Room' WHERE equipment_type = 'manikin' AND location IS NULL;

-- Past VR sessions (1 Sep to 15 Nov 2026) for semester 1 and 2 students, 2 per session.
-- Each completed session is owned by one of the two students enrolled in it (the one who scheduled it).
-- Earlier runs gave faculty owners; those VR sessions in the range are deleted first (their enrollments cascade).
-- Skipped if a student-owned VR session already exists in that range, so delete the old seed before re-running.
DELIMITER $$
DROP PROCEDURE IF EXISTS seed_vr_sessions$$
CREATE PROCEDURE seed_vr_sessions()
BEGIN
  DECLARE existing INT DEFAULT 0;
  DELETE sd FROM session_details sd
  JOIN sessions s ON s.session_id = sd.session_id
  JOIN users u ON u.user_id = sd.user_id
  WHERE s.category = 'VR Session' AND u.role = 'faculty'
    AND sd.session_date BETWEEN '2026-09-01' AND '2026-11-15';

  SELECT COUNT(*) INTO existing
  FROM session_details sd JOIN sessions s ON s.session_id = sd.session_id
  WHERE s.category = 'VR Session' AND sd.session_date BETWEEN '2026-09-01' AND '2026-11-15';

  IF existing = 0 THEN
    SET @n := (SELECT COUNT(*) FROM users WHERE role = 'student' AND semester IN (1, 2));
    IF @n < 4 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Seed VR sessions needs at least 4 semester 1-2 students';
    END IF;

    SET @needed := CEIL(@n / 2);
    SET @total := @needed + FLOOR((@needed - 1) / 9);

    START TRANSACTION;

    CREATE TEMPORARY TABLE vr_slots (
      k INT PRIMARY KEY, session_date DATE, start_time TIME, end_time TIME
    );
    INSERT INTO vr_slots (k, session_date, start_time, end_time)
    WITH RECURSIVE days AS (
      SELECT DATE('2026-09-01') AS d
      UNION ALL SELECT d + INTERVAL 1 DAY FROM days WHERE d < '2026-11-15'
    ),
    slot_times (st, et) AS (
      SELECT TIME('09:00:00'), TIME('10:00:00')
      UNION ALL SELECT TIME('10:00:00'), TIME('11:00:00')
      UNION ALL SELECT TIME('11:00:00'), TIME('12:00:00')
      UNION ALL SELECT TIME('13:00:00'), TIME('14:00:00')
      UNION ALL SELECT TIME('14:00:00'), TIME('15:00:00')
    ),
    grid AS (
      SELECT d, st, et FROM days CROSS JOIN slot_times WHERE DAYOFWEEK(d) BETWEEN 2 AND 6
    )
    SELECT ROW_NUMBER() OVER (ORDER BY d, st) - 1, d, st, et FROM grid;
    SET @S := (SELECT COUNT(*) FROM vr_slots);

    CREATE TEMPORARY TABLE vr_tmpl (tmpl INT PRIMARY KEY, session_id INT NOT NULL);
    INSERT INTO vr_tmpl (tmpl, session_id)
    SELECT ROW_NUMBER() OVER (ORDER BY session_id) - 1, session_id
    FROM sessions WHERE category = 'VR Session' AND student_schedulable = TRUE;
    SET @tmpl_count := (SELECT COUNT(*) FROM vr_tmpl);
    IF @tmpl_count = 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No student-schedulable VR session template found';
    END IF;

    CREATE TEMPORARY TABLE vr_students (rn INT PRIMARY KEY, user_id CHAR(8) NOT NULL);
    INSERT INTO vr_students (rn, user_id)
    SELECT ROW_NUMBER() OVER (ORDER BY user_id) - 1, user_id
    FROM users WHERE role = 'student' AND semester IN (1, 2);

    CREATE TEMPORARY TABLE vr_plan (
      i INT PRIMARY KEY, k INT NOT NULL, status VARCHAR(12) NOT NULL, tmpl INT NOT NULL, owner_rn INT NULL
    );
    INSERT INTO vr_plan (i, k, status, tmpl)
    WITH RECURSIVE seq AS (
      SELECT 0 AS i UNION ALL SELECT i + 1 FROM seq WHERE i < @total - 1
    )
    SELECT i, FLOOR(i * @S / @total), IF(i % 10 = 9, 'cancelled', 'completed'), i % @tmpl_count
    FROM seq;

    -- Completed session c is enrolled with student pair c (students 2c and 2c+1); its owner is one of them, the student who scheduled it.
    -- Cancelled sessions have no students, so their owner is random.
    CREATE TEMPORARY TABLE vr_pairs AS
    SELECT i, ROW_NUMBER() OVER (ORDER BY i) - 1 AS c FROM vr_plan WHERE status = 'completed';
    UPDATE vr_plan p LEFT JOIN vr_pairs d ON d.i = p.i
    SET p.owner_rn = IF(d.c IS NULL,
      FLOOR(RAND() * @n),
      LEAST(2 * d.c + FLOOR(RAND() * 2), @n - 1));

    INSERT INTO session_details (session_id, session_date, start_time, end_time, user_id, max_students, status)
    SELECT t.session_id, s.session_date, s.start_time, s.end_time, f.user_id, 2, p.status
    FROM vr_plan p
    JOIN vr_slots s ON s.k = p.k
    JOIN vr_tmpl t ON t.tmpl = p.tmpl
    JOIN vr_students f ON f.rn = p.owner_rn
    ORDER BY p.i;
    CREATE TEMPORARY TABLE vr_map AS
    SELECT p.i, sd.session_detail_id
    FROM vr_plan p
    JOIN vr_slots s ON s.k = p.k
    JOIN session_details sd ON sd.session_date = s.session_date AND sd.start_time = s.start_time
    JOIN sessions t ON t.session_id = sd.session_id AND t.category = 'VR Session';

    INSERT INTO session_detail_rooms (session_detail_id, room_id, room_purpose)
    SELECT m.session_detail_id, (SELECT room_id FROM rooms WHERE room_name = 'VR Lab A'), 'vr_lab'
    FROM vr_map m;

    CREATE TEMPORARY TABLE vr_done AS
    SELECT m.session_detail_id, ROW_NUMBER() OVER (ORDER BY m.i) - 1 AS c
    FROM vr_map m JOIN vr_plan p ON p.i = m.i WHERE p.status = 'completed';

    INSERT INTO session_enrollments (session_detail_id, user_id)
    SELECT d.session_detail_id, st.user_id
    FROM vr_students st
    JOIN vr_done d ON d.c = FLOOR(st.rn / 2);

    COMMIT;

    DROP TEMPORARY TABLE vr_slots, vr_tmpl, vr_pairs, vr_plan, vr_map, vr_students, vr_done;
  END IF;
END$$
DELIMITER ;

CALL seed_vr_sessions();
DROP PROCEDURE seed_vr_sessions;
