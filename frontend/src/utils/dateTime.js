// Session dates are calendar days ('YYYY-MM-DD'); parsing them with new Date(str) treats them as UTC midnight.
export const toLocalDate = (value) => {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  const date = match ? new Date(+match[1], +match[2] - 1, +match[3]) : new Date(value);
  return isNaN(date.getTime()) ? null : date;
};

export const formatDate = (value) => {
  const date = toLocalDate(value);
  if (!date) return 'No date';
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

// Accepts MySQL TIME strings ('HH:MM[:SS]') and returns e.g. '9:00 AM'.
export const formatTime = (value) => {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || ''));
  if (!match) return 'N/A';
  const hour = Number(match[1]);
  const period = hour >= 12 ? 'PM' : 'AM';
  return `${hour % 12 || 12}:${match[2]} ${period}`;
};
