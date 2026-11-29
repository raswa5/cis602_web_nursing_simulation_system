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
('Medicine Supply A', 'med_room', 5, 'Clinical Science Building, Floor 2', 'Medicine room for simulations'),
('Medicine Supply B', 'med_room', 5, 'Clinical Science Building, Floor 2', 'Medicine supply room for simulations'),
('Medicine Supply C', 'med_room', 5, 'Clinical Science Building, Floor 2', 'Medicine supply room for simulations'),
('Moulage Room', 'other', 10, 'Clinical Science Building, Floor 2', 'Room for moulage and special effects makeup'),
('Storage Room', 'other', 8, 'Clinical Science Building, Floor 2', 'Storage for simulation equipment and supplies');

-- Insert equipment (manikins); bookable per session
INSERT INTO equipment (name, equipment_type, location) VALUES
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
