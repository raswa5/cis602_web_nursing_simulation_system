-- Run by make update-data. Every part is safe to repeat: faculty rows are skipped if they exist,
-- and the schedule adds nothing when sessions already exist in its date range.

-- Equipment, maintenance and standardized patients (same definitions as database/create.sql).
CREATE TABLE IF NOT EXISTS equipment (
    equipment_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    equipment_type ENUM('manikin', 'task_trainer', 'screen_simulator', 'patient_monitor_ehr', 'medical_emergency', 'other') NOT NULL DEFAULT 'other',
    location VARCHAR(100) DEFAULT NULL,
    notes VARCHAR(500) DEFAULT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- Existing tables keep their old enum, so widen it, move iv_pump rows, then narrow it again.
ALTER TABLE equipment MODIFY equipment_type ENUM('manikin', 'task_trainer', 'screen_simulator', 'patient_monitor_ehr', 'medical_emergency', 'iv_pump', 'other') NOT NULL DEFAULT 'other';
UPDATE equipment SET equipment_type = 'medical_emergency' WHERE equipment_type = 'iv_pump';
ALTER TABLE equipment MODIFY equipment_type ENUM('manikin', 'task_trainer', 'screen_simulator', 'patient_monitor_ehr', 'medical_emergency', 'other') NOT NULL DEFAULT 'other';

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

CREATE TABLE IF NOT EXISTS standardized_patients (
    sp_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    notes VARCHAR(500) DEFAULT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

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

CREATE TABLE IF NOT EXISTS session_detail_equipment (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_detail_id INT NOT NULL,
    equipment_id INT NOT NULL,
    FOREIGN KEY (session_detail_id) REFERENCES session_details(session_detail_id) ON DELETE CASCADE,
    FOREIGN KEY (equipment_id) REFERENCES equipment(equipment_id) ON DELETE RESTRICT,
    UNIQUE KEY unique_session_equipment (session_detail_id, equipment_id),
    KEY idx_session_detail_equipment_item (equipment_id)
);

CREATE TABLE IF NOT EXISTS session_detail_standardized_patients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    session_detail_id INT NOT NULL,
    sp_id INT NOT NULL,
    FOREIGN KEY (session_detail_id) REFERENCES session_details(session_detail_id) ON DELETE CASCADE,
    FOREIGN KEY (sp_id) REFERENCES standardized_patients(sp_id) ON DELETE RESTRICT,
    UNIQUE KEY unique_session_patient (session_detail_id, sp_id),
    KEY idx_session_detail_patient (sp_id)
);
