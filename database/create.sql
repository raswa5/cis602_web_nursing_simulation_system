-- Create missing tables without deleting existing project data.
CREATE TABLE IF NOT EXISTS users (
    user_id CHAR(8) PRIMARY KEY,
    auth_user_id VARCHAR(64) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    role ENUM('student', 'faculty', 'admin') NOT NULL,
    department VARCHAR(100) DEFAULT 'Nursing',
    -- Program semester for students (1-4); NULL for faculty and admins.
    semester TINYINT UNSIGNED NULL CHECK (semester BETWEEN 1 AND 4),
    -- Section within the semester (1-8); NULL for faculty and admins.
    section TINYINT UNSIGNED NULL CHECK (section BETWEEN 1 AND 8),
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    temp_password_expires_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Physical rooms; room_type decides which booking slot (sim lab, debrief, ...) a room can fill.
CREATE TABLE IF NOT EXISTS rooms (
    room_id INT AUTO_INCREMENT PRIMARY KEY,
    room_name VARCHAR(100) NOT NULL,
    room_type ENUM('sim_lab', 'debrief_room', 'med_room', 'control_room', 'vr_lab', 'skills_lab', 'rec_room', 'other') DEFAULT 'other',
    capacity INT DEFAULT 12,
    location VARCHAR(100) DEFAULT NULL,
    description VARCHAR(200) DEFAULT NULL
);

-- Session templates (shown as "Templates" in the UI); scheduled instances live in session_details.
CREATE TABLE IF NOT EXISTS sessions (
    session_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(200) NOT NULL UNIQUE,
    description TEXT,
    category VARCHAR(50) DEFAULT 'Clinical Simulation',
    color VARCHAR(7) DEFAULT '#3b82f6',
    typical_duration INT DEFAULT 120,
    recommended_max_students INT DEFAULT 12,
    student_schedulable BOOLEAN DEFAULT FALSE,
    faculty_schedulable BOOLEAN DEFAULT FALSE,
    required_room_types VARCHAR(200) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- One scheduled occurrence of a template; user_id is the owner/instructor.
CREATE TABLE IF NOT EXISTS session_details (
    session_detail_id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    session_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    user_id CHAR(8) NOT NULL,
    max_students INT DEFAULT 12,
    status ENUM('scheduled', 'in-progress', 'completed', 'cancelled') DEFAULT 'scheduled',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE RESTRICT,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
    CHECK (end_time > start_time)
);

-- Rooms booked for a session, at most one per purpose.
CREATE TABLE IF NOT EXISTS session_detail_rooms (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_detail_id INT NOT NULL,
    room_id INT NOT NULL,
    room_purpose ENUM('sim_lab', 'debrief_room', 'med_room', 'control_room', 'vr_lab', 'skills_lab','rec_room', 'other') NOT NULL,
    FOREIGN KEY (session_detail_id) REFERENCES session_details(session_detail_id) ON DELETE CASCADE,
    FOREIGN KEY (room_id) REFERENCES rooms(room_id) ON DELETE RESTRICT,
    UNIQUE KEY unique_session_room (session_detail_id, room_purpose)
);

-- Student sign-ups for a scheduled session, with attendance.
CREATE TABLE IF NOT EXISTS session_enrollments (
    enrollment_id INT AUTO_INCREMENT PRIMARY KEY,
    session_detail_id INT NOT NULL,
    user_id CHAR(8) NOT NULL,
    registered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    attendance ENUM('present', 'absent') DEFAULT NULL,
    feedback_submitted BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (session_detail_id) REFERENCES session_details(session_detail_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    UNIQUE KEY unique_enrollment (session_detail_id, user_id)
);

-- One feedback entry per enrollment; viewed_at marks when the instructor read it.
CREATE TABLE IF NOT EXISTS session_feedback (
    feedback_id INT AUTO_INCREMENT PRIMARY KEY,
    enrollment_id INT NOT NULL UNIQUE,
    rating INT CHECK (rating BETWEEN 1 AND 5),
    comments TEXT,
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    viewed_at TIMESTAMP NULL,
    FOREIGN KEY (enrollment_id) REFERENCES session_enrollments(enrollment_id) ON DELETE CASCADE
);

-- Bookable equipment; each row is one physical item (e.g. "Manikin HAL-1").
CREATE TABLE IF NOT EXISTS equipment (
    equipment_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    equipment_type ENUM('manikin', 'task_trainer', 'screen_simulator', 'patient_monitor_ehr', 'medical_emergency', 'other') NOT NULL DEFAULT 'other',
    location VARCHAR(100) DEFAULT NULL,
    notes VARCHAR(500) DEFAULT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- Blocks an equipment item from being booked (repairs, calibration); times are server local.
CREATE TABLE IF NOT EXISTS equipment_maintenance (
    maintenance_id INT AUTO_INCREMENT PRIMARY KEY,
    equipment_id INT NOT NULL,
    start_at DATETIME NOT NULL,
    end_at DATETIME NOT NULL,
    reason VARCHAR(200) DEFAULT NULL,
    FOREIGN KEY (equipment_id) REFERENCES equipment(equipment_id) ON DELETE CASCADE,
    KEY idx_equipment_maintenance_equipment (equipment_id),
    CHECK (end_at > start_at)
);

-- Standardized patients are people without accounts; admins manage them and they never sign in.
CREATE TABLE IF NOT EXISTS standardized_patients (
    sp_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    notes VARCHAR(500) DEFAULT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- Equipment booked for a scheduled session (optional per session).
CREATE TABLE IF NOT EXISTS session_detail_equipment (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_detail_id INT NOT NULL,
    equipment_id INT NOT NULL,
    FOREIGN KEY (session_detail_id) REFERENCES session_details(session_detail_id) ON DELETE CASCADE,
    FOREIGN KEY (equipment_id) REFERENCES equipment(equipment_id) ON DELETE RESTRICT,
    UNIQUE KEY unique_session_equipment (session_detail_id, equipment_id),
    KEY idx_session_detail_equipment_item (equipment_id)
);

-- Standardized patients booked for a scheduled session (optional per session).
CREATE TABLE IF NOT EXISTS session_detail_standardized_patients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_detail_id INT NOT NULL,
    sp_id INT NOT NULL,
    FOREIGN KEY (session_detail_id) REFERENCES session_details(session_detail_id) ON DELETE CASCADE,
    FOREIGN KEY (sp_id) REFERENCES standardized_patients(sp_id) ON DELETE RESTRICT,
    UNIQUE KEY unique_session_patient (session_detail_id, sp_id),
    KEY idx_session_detail_patient (sp_id)
);

-- Indexes for the calendar, per-instructor and status filters.
CREATE INDEX idx_session_details_date ON session_details(session_date);
CREATE INDEX idx_session_details_user ON session_details(user_id);
CREATE INDEX idx_session_details_status ON session_details(status);
CREATE INDEX idx_session_details_session ON session_details(session_id);
CREATE INDEX idx_sessions_category ON sessions(category);
CREATE INDEX idx_sessions_student_schedulable ON sessions(student_schedulable);
CREATE INDEX idx_rooms_type ON rooms(room_type);
CREATE INDEX idx_session_detail_rooms_session ON session_detail_rooms(session_detail_id);
CREATE INDEX idx_enrollments_user ON session_enrollments(user_id);