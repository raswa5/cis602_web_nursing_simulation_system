-- Run by make update-data. Seeds equipment only; the tables must already exist (see database/create.sql).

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
