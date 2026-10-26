-- Insert users
-- NOTE: auth_user_id values below are placeholders; real rows are created
-- automatically by the SuperTokens signup override in backend/config/supertokens.js
INSERT INTO users (user_id, auth_user_id, name, email, role, department) VALUES
('ADM00001', 'UWzjz6Viv5cr2FrqyqmAe646P6x1', 'Asutosh Basnet', 'asutosh.basnet@mnsu.edu', 'admin', 'Nursing'),
('FAC00001', '2YPHWmz5Xceh7oZYTqlH6ksLjrH3','Prof. Kripa Kunwar', 'kripa.kunwar@my.southcentral.edu', 'faculty', 'Nursing'),
('FAC00002', 'pmZYVC2nugRMuCmrdo62D24UQCQ2', 'Dr. Daniel Shaha', 'zj2404bo@gmail.com', 'faculty', 'Nursing'),
('FAC00003', 'GUslzcqWfJUIempqO4KHpsTkCPN2', 'Dr. Firdavs Atabaev', 'firdavs.atabaev@mnsu.edu', 'faculty', 'Nursing'),
('STU00001', 'nXAc1zAFY2eKRRAqDkaXuJ56xR42', 'Sarah Miller', 'zj2404bo@outlook.com', 'student', 'Nursing'),
('STU00002', 'mrY5jaOKdsgcSoJBMnMZ80R4b8x1', 'Revanth Ravipudi', 'revanth.ravipudi@mnsu.edu', 'student', 'Nursing'),
('STU00003', 'ADRHnXidIec30LcasCoKb2JRrVv1', 'Swornashabi Shiwakoti', 'swornashabi.shiwakoti@mnsu.edu', 'student', 'Nursing');

-- Insert rooms (with room_type) - room_id will auto-increment
INSERT INTO rooms (room_name, room_type, capacity, location, description) VALUES
('Medical Room A', 'sim_lab', 14, 'Clinical Science Building, Floor 2', 'Adult Simulation Lab'),
('Medical Room B', 'sim_lab', 14, 'Clinical Science Building, Floor 2', 'Adult Simulation Lab'),
('Medical Room C', 'sim_lab', 14, 'Clinical Science Building, Floor 2', 'Adult Simulation Lab'),
('Debrief Room A', 'debrief_room', 20, 'Clinical Science Building, Floor 2', 'Post-simulation discussion room'),
('Debrief Room B', 'debrief_room', 20, 'Clinical Science Building, Floor 2', 'Post-simulation discussion room'),
('Debrief Room C', 'debrief_room', 20, 'Clinical Science Building, Floor 2', 'Post-simulation discussion room'),
('Skills Lab', 'skills_lab', 50, 'Clinical Science Building, Floor 2', 'Clinical skills practice lab'),
('ICU Simulation', 'sim_lab', 8, 'Clinical Science Building, Floor 2', 'Intensive care simulation'),
('VR Lab A', 'vr_lab', 12, 'Clinical Science Building, Floor 2', 'Virtual reality simulation lab'),
('VR Lab B', 'vr_lab', 12, 'Clinical Science Building, Floor 2', 'Virtual reality simulation lab'),
('VR Lab C', 'vr_lab', 12, 'Clinical Science Building, Floor 2', 'Virtual reality simulation lab'),
('Recording Room A', 'rec_room', 6, 'Clinical Science Building, Floor 2', 'Session recording and review room'),
('Recording Room B', 'rec_room', 6, 'Clinical Science Building, Floor 2', 'Session recording and review room'),
('Recording Room C', 'rec_room', 6, 'Clinical Science Building, Floor 2', 'Session recording and review room'),
('Pediatric Sim Lab', 'sim_lab', 14, 'Clinical Science Building, Floor 2', 'Pediatric simulation lab'),
('Delivery Room', 'sim_lab', 20, 'Clinical Science Building, Floor 2', 'Labor and delivery simulation room'),
('Control Room A', 'control_room', 4, 'Clinical Science Building, Floor 2', 'Simulation control room'),
('Control Room B', 'control_room', 4, 'Clinical Science Building, Floor 2', 'Simulation control room'),
('Control Room C', 'control_room', 4, 'Clinical Science Building, Floor 2', 'Simulation control room'),
('Home Health Lab', 'sim_lab', 5, 'Clinical Science Building, Floor 2', 'Home health care simulation lab'),
('Medcine Supply A', 'med_room', 5, 'Clinical Science Building, Floor 2', 'Medicine room for simulations'),
('Medcine Supply B', 'med_room', 5, 'Clinical Science Building, Floor 2', 'Medicine supply room for simulations'),
('Medcine Supply C', 'med_room', 5, 'Clinical Science Building, Floor 2', 'Medicine supply room for simulations'),
('Moulage Room', 'other', 10, 'Clinical Science Building, Floor 2', 'Room for moulage and special effects makeup'),
('Storage Room', 'other', 8, 'Clinical Science Building, Floor 2', 'Storage for simulation equipment and supplies');

-- Insert session templates (with required_room_types)
INSERT INTO sessions (name, description, category, color, typical_duration, recommended_max_students, student_schedulable, faculty_schedulable, required_room_types) VALUES
-- Clinical Simulations (Faculty only - FALSE student, TRUE faculty) - require sim_lab
('Cardiac Emergency Response', 'Patient experiencing acute MI with complications requiring immediate intervention', 'Clinical Simulation', '#3b82f6', 120, 12, FALSE, TRUE, 'sim_lab'),
('Post-Operative Care', 'Managing post-surgical patient recovery and complications', 'Clinical Simulation', '#3b82f6', 120, 15, FALSE, TRUE, 'sim_lab'),
('Neonatal Resuscitation', 'Newborn resuscitation procedures following delivery complications', 'Clinical Simulation', '#3b82f6', 120, 10, FALSE, TRUE, 'sim_lab'),
('ICU Critical Care', 'Intensive care unit patient management with multiple organ systems', 'Clinical Simulation', '#3b82f6', 180, 8, FALSE, TRUE, 'sim_lab'),
('Labor and Delivery', 'Normal vaginal delivery simulation with potential complications', 'Clinical Simulation', '#3b82f6', 180, 12, FALSE, TRUE, 'sim_lab'),
('Respiratory Distress', 'Patient with acute respiratory failure requiring ventilation support', 'Clinical Simulation', '#3b82f6', 120, 10, FALSE, TRUE, 'sim_lab'),
('Sepsis Management', 'Recognition and treatment of septic shock', 'Clinical Simulation', '#3b82f6', 120, 12, FALSE, TRUE, 'sim_lab'),
('Stroke Assessment', 'Acute stroke recognition and immediate interventions', 'Clinical Simulation', '#3b82f6', 120, 10, FALSE, TRUE, 'sim_lab'),

-- Skills Labs (Faculty only - FALSE student, TRUE faculty) - require skills_lab
('Pediatric Assessment', 'Routine well-child exam with developmental screening', 'Skills Lab', '#10b981', 120, 10, FALSE, TRUE, 'skills_lab'),
('Medication Administration', 'Safe medication practices and error prevention', 'Skills Lab', '#10b981', 120, 8, FALSE, TRUE, 'skills_lab'),
('IV Insertion', 'Peripheral and central line insertion techniques', 'Skills Lab', '#10b981', 90, 12, FALSE, TRUE, 'skills_lab'),
('Catheterization Skills', 'Urinary catheter insertion and care procedures', 'Skills Lab', '#10b981', 90, 10, FALSE, TRUE, 'skills_lab'),
('Wound Care Basics', 'Basic wound assessment and dressing change techniques', 'Skills Lab', '#10b981', 120, 15, FALSE, TRUE, 'skills_lab'),
('Vital Signs Mastery', 'Accurate vital sign measurement and interpretation', 'Skills Lab', '#10b981', 60, 20, FALSE, TRUE, 'skills_lab'),

-- Workshops (Faculty only - FALSE student, TRUE faculty) - require skills_lab
('Wound Care Workshop', 'Advanced wound assessment and treatment techniques', 'Workshop', '#06b6d4', 120, 20, FALSE, TRUE, 'skills_lab'),
('Diabetic Crisis Management', 'Managing DKA and hypoglycemic emergencies', 'Workshop', '#06b6d4', 120, 15, FALSE, TRUE, 'skills_lab'),
('Pain Management', 'Comprehensive pain assessment and intervention methods', 'Workshop', '#06b6d4', 90, 20, FALSE, TRUE, 'skills_lab'),
('Infection Control', 'Current evidence-based infection prevention protocols', 'Workshop', '#06b6d4', 90, 25, FALSE, TRUE, 'skills_lab'),

-- Team Training (Faculty only - FALSE student, TRUE faculty) - require sim_lab
('Emergency Triage', 'Mass casualty incident triage protocols', 'Team Training', '#ef4444', 120, 12, FALSE, TRUE, 'sim_lab'),
('Code Blue Response', 'Coordinated response to cardiac arrest situations', 'Team Training', '#ef4444', 90, 10, FALSE, TRUE, 'sim_lab'),
('Trauma Team Activation', 'Multi-trauma patient management with interdisciplinary team', 'Team Training', '#ef4444', 150, 8, FALSE, TRUE, 'sim_lab'),
('Rapid Response Drills', 'Early recognition and intervention for deteriorating patients', 'Team Training', '#ef4444', 90, 12, FALSE, TRUE, 'sim_lab'),

-- VR Sessions (Students can schedule - TRUE student, FALSE faculty) - require vr_lab
('VR Basic Patient Assessment', 'Virtual reality practice of head-to-toe patient assessment', 'VR Session', '#a855f7', 60, 12, TRUE, FALSE, 'vr_lab'),
('VR Medication Administration', 'VR practice of safe medication preparation and administration', 'VR Session', '#a855f7', 60, 12, TRUE, FALSE, 'vr_lab'),
('VR Vital Signs Practice', 'Virtual reality vital signs measurement and documentation', 'VR Session', '#a855f7', 45, 15, TRUE, FALSE, 'vr_lab'),
('VR IV Therapy', 'VR simulation of IV insertion and management techniques', 'VR Session', '#a855f7', 60, 12, TRUE, FALSE, 'vr_lab'),
('VR Wound Care', 'Virtual reality wound assessment and dressing change practice', 'VR Session', '#a855f7', 60, 12, TRUE, FALSE, 'vr_lab'),
('VR Surgical Procedures', 'Virtual reality practice of common surgical interventions', 'VR Session', '#a855f7', 90, 12, TRUE, FALSE, 'vr_lab'),
('VR Anatomy Exploration', 'Interactive 3D anatomy learning in virtual reality', 'VR Session', '#a855f7', 60, 12, TRUE, FALSE, 'vr_lab'),
('VR Emergency Scenarios', 'Immersive emergency response training in VR environment', 'VR Session', '#a855f7', 120, 10, TRUE, FALSE, 'vr_lab'),
('VR Patient Communication', 'Virtual reality practice of therapeutic communication skills', 'VR Session', '#a855f7', 60, 15, TRUE, FALSE, 'vr_lab'),
('VR Catheterization', 'VR practice of urinary catheter insertion procedures', 'VR Session', '#a855f7', 45, 12, TRUE, FALSE, 'vr_lab'),
('VR Pediatric Care', 'Virtual reality pediatric nursing skills practice', 'VR Session', '#a855f7', 75, 10, TRUE, FALSE, 'vr_lab'),
('VR Mental Health Assessment', 'VR scenarios for psychiatric nursing skill development', 'VR Session', '#a855f7', 90, 12, TRUE, FALSE, 'vr_lab'),
('VR Infection Control', 'Virtual reality practice of isolation and PPE protocols', 'VR Session', '#a855f7', 45, 15, TRUE, FALSE, 'vr_lab'),
('VR Code Response', 'VR practice of emergency code team protocols', 'VR Session', '#a855f7', 60, 10, TRUE, FALSE, 'vr_lab'),

-- Exam Sessions (Students can schedule - TRUE student, FALSE faculty) - require rec_room
('Week 3 Skills Check', 'Early semester basic skills competency verification', 'Exam Session', '#f59e0b', 45, 1, TRUE, FALSE, 'rec_room'),
('Week 6 Practical Exam', 'Mid-term practical nursing skills assessment', 'Exam Session', '#f59e0b', 60, 1, TRUE, FALSE, 'rec_room'),
('Week 9 Clinical Competency', 'Advanced clinical skills evaluation checkpoint', 'Exam Session', '#f59e0b', 75, 1, TRUE, FALSE, 'rec_room'),
('Week 12 OSCE', 'Objective Structured Clinical Examination', 'Exam Session', '#f59e0b', 120, 1, TRUE, FALSE, 'rec_room'),
('Final Skills Validation', 'End-of-semester comprehensive skills assessment', 'Exam Session', '#f59e0b', 90, 1, TRUE, FALSE, 'rec_room'),
('Medication Dosage Exam', 'Pharmacology calculation and administration assessment', 'Exam Session', '#f59e0b', 60, 1, TRUE, FALSE, 'rec_room'),
('IV Therapy Competency', 'Intravenous therapy skills validation exam', 'Exam Session', '#f59e0b', 45, 1, TRUE, FALSE, 'rec_room'),
('Wound Care Competency', 'Wound assessment and care practical examination', 'Exam Session', '#f59e0b', 45, 1, TRUE, FALSE, 'rec_room'),
('Catheterization Exam', 'Urinary catheterization technique assessment', 'Exam Session', '#f59e0b', 30, 1, TRUE, FALSE, 'rec_room'),
('Vital Signs Competency', 'Vital signs measurement accuracy assessment', 'Exam Session', '#f59e0b', 30, 1, TRUE, FALSE, 'rec_room'),
('Pediatric Skills Exam', 'Pediatric nursing skills practical evaluation', 'Exam Session', '#f59e0b', 60, 1, TRUE, FALSE, 'rec_room'),
('Emergency Response Exam', 'Emergency nursing procedures assessment', 'Exam Session', '#f59e0b', 75, 1, TRUE, FALSE, 'rec_room'),
('Documentation Skills Test', 'Nursing documentation and charting evaluation', 'Exam Session', '#f59e0b', 45, 1, TRUE, FALSE, 'rec_room'),
('Physical Assessment Exam', 'Head-to-toe assessment skills validation', 'Exam Session', '#f59e0b', 60, 1, TRUE, FALSE, 'rec_room'),

-- Assessment (Faculty only - FALSE student, TRUE faculty) - require sim_lab
('Clinical Competency', 'Evaluation of core clinical nursing skills', 'Assessment', '#ef4444', 60, 1, FALSE, TRUE, 'sim_lab'),
('Skills Validation', 'Verification of specific procedural competencies', 'Assessment', '#ef4444', 45, 1, FALSE, TRUE, 'sim_lab'),

-- Orientation (Faculty only - FALSE student, TRUE faculty) - require skills_lab
('Center Orientation', 'Introduction to simulation center facilities and equipment', 'Orientation', '#8b5cf6', 60, 30, FALSE, TRUE, 'skills_lab'),
('Student Onboarding', 'Overview of simulation program expectations and procedures', 'Orientation', '#8b5cf6', 90, 50, FALSE, TRUE, 'skills_lab'),

-- Debriefing (Faculty only - FALSE student, TRUE faculty) - require debrief_room
('Post-Sim Reflection', 'Structured debriefing following simulation scenarios', 'Debriefing', '#ec4899', 60, 15, FALSE, TRUE, 'debrief_room'),
('Clinical Review', 'Discussion of real clinical experiences and learning', 'Debriefing', '#ec4899', 45, 20, FALSE, TRUE, 'debrief_room');

-- Insert session details (10 actual scheduled sessions - NOTE: room_id removed, will use session_detail_rooms)
INSERT INTO session_details (session_id, session_date, start_time, end_time, user_id, max_students, status) VALUES
-- 5 Completed sessions
(1, '2024-11-15', '09:00:00', '11:00:00', 'FAC00001', 12, 'completed'),
(9, '2024-11-18', '13:00:00', '15:00:00', 'FAC00001', 10, 'completed'),
(2, '2024-11-22', '10:00:00', '12:00:00', 'FAC00002', 15, 'completed'),
(15, '2024-11-25', '14:00:00', '16:00:00', 'FAC00002', 20, 'completed'),
(10, '2024-11-28', '09:00:00', '11:00:00', 'STU00001', 8, 'completed'),
-- 5 Scheduled sessions
(19, '2025-12-10', '09:00:00', '11:00:00', 'FAC00001', 12, 'scheduled'),
(3, '2025-12-12', '13:00:00', '15:00:00', 'FAC00001', 10, 'scheduled'),
(1, '2025-12-15', '10:00:00', '12:00:00', 'FAC00002', 8, 'scheduled'),
(16, '2025-12-18', '14:00:00', '16:00:00', 'FAC00002', 15, 'scheduled'),
(5, '2025-12-20', '09:00:00', '12:00:00', 'STU00001', 12, 'scheduled'),
-- 5 In-progress sessions
(7, '2025-01-04', '09:00:00', '11:00:00', 'FAC00001', 10, 'in-progress'),
(8, '2025-01-04', '13:00:00', '15:00:00', 'FAC00001', 12, 'in-progress'),
(4, '2025-01-04', '10:00:00', '12:00:00', 'FAC00002', 15, 'in-progress'),
(6, '2025-01-04', '14:00:00', '16:00:00', 'FAC00002', 12, 'in-progress'),
(14, '2025-01-04', '09:00:00', '11:00:00', 'STU00001', 20, 'in-progress'),
-- 5 Cancelled sessions
(12, '2024-11-20', '09:00:00', '10:00:00', 'FAC00001', 25, 'cancelled'),
(11, '2024-11-22', '11:00:00', '12:00:00', 'FAC00001', 15, 'cancelled'),
(13, '2024-11-24', '13:00:00', '14:00:00', 'FAC00002', 30, 'cancelled'),
(18, '2024-11-26', '14:00:00', '15:00:00', 'FAC00002', 10, 'cancelled'),
(17, '2024-11-28', '15:00:00', '16:00:00', 'STU00001', 8, 'cancelled');

-- Insert room assignments for session details
INSERT INTO session_detail_rooms (session_detail_id, room_id, room_purpose) VALUES
-- Session 1: Cardiac Emergency (sim_lab)
(1, 1, 'sim_lab'),
-- Session 2: Pediatric Assessment (skills_lab)
(2, 7, 'skills_lab'),
-- Session 3: Post-Op Care (sim_lab)
(3, 2, 'sim_lab'),
-- Session 4: Wound Care Workshop (skills_lab)
(4, 7, 'skills_lab'),
-- Session 5: Medication Administration (skills_lab)
(5, 7, 'skills_lab'),
-- Session 6: Emergency Triage (sim_lab)
(6, 3, 'sim_lab'),
-- Session 7: Neonatal Resuscitation (sim_lab)
(7, 13, 'sim_lab'),
-- Session 8: Cardiac Emergency again (sim_lab)
(8, 8, 'sim_lab'),
-- Session 9: Diabetic Crisis Management (skills_lab)
(9, 7, 'skills_lab'),
-- Session 10: Labor and Delivery (sim_lab)
(10, 14, 'sim_lab');

-- Insert enrollments
INSERT INTO session_enrollments (session_detail_id, user_id, attendance, feedback_submitted) VALUES
(1, 'STU00001', 'present', TRUE),
(2, 'STU00001', 'present', TRUE),
(3, 'STU00001', 'present', TRUE),
(4, 'STU00001', 'present', FALSE),
(5, 'STU00001', 'present', FALSE),
(6, 'STU00001', NULL, FALSE),
(7, 'STU00001', NULL, FALSE),
(8, 'STU00001', NULL, FALSE),
(9, 'STU00001', NULL, FALSE),
(10, 'STU00001', NULL, FALSE),
(11, 'STU00001', NULL, FALSE),
(12, 'STU00001', NULL, FALSE),
(13, 'STU00001', NULL, FALSE),
(14, 'STU00001', NULL, FALSE),
(16, 'STU00001', NULL, FALSE),
(17, 'STU00001', NULL, FALSE),
(18, 'STU00001', NULL, FALSE),
(19, 'STU00001', NULL, FALSE);

-- Insert feedback
INSERT INTO session_feedback (enrollment_id, rating, comments) VALUES
(1, 5, 'Excellent session! The cardiac emergency scenario was very realistic and helped me understand the urgency of MI management.'),
(2, 4, 'Great pediatric assessment practice. Would have liked more time with different age groups.'),
(3, 5, 'The post-op care simulation was incredibly helpful. I feel much more confident managing post-surgical patients now.');