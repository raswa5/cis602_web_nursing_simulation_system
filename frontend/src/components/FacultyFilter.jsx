import React from 'react';

// Instructor filter for admins; a dropdown scales to any number of faculty, unlike one button each.
function FacultyFilter({ faculty, value, onChange }) {
  return (
    <label className="filter-select">
      <span>Instructor</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="all">All instructors</option>
        {faculty.map((f) => (
          <option key={f.user_id} value={f.user_id}>{f.name}</option>
        ))}
      </select>
    </label>
  );
}

export default FacultyFilter;
