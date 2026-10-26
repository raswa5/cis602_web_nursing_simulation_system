/**
 * Maverick Nursing Center - Email Scheduler Service
 * Handles scheduling and sending of reminder emails for sessions
 */

const { sendEmail } = require('../config/email');
const {
  get24HourReminderTemplate,
  get1HourReminderTemplate,
} = require('../config/emailTemplates');

/**
 * Schedule reminder emails for a session enrollment
 * @param {Object} enrollmentData - Enrollment information
 * @param {number} enrollmentData.enrollment_id - Enrollment ID
 * @param {string} enrollmentData.student_email - Student email
 * @param {string} enrollmentData.student_name - Student name
 * @param {string} enrollmentData.session_title - Session title
 * @param {Date} enrollmentData.session_start - Session start time
 * @param {string} enrollmentData.room_name - Room name
 * @param {string} enrollmentData.instructor_name - Instructor name
 * @param {string} enrollmentData.instructor_email - Instructor email
 */
const scheduleReminderEmails = (enrollmentData) => {
  const sessionStart = new Date(enrollmentData.session_start);

  // Calculate reminder times
  const twentyFourHoursBefore = new Date(sessionStart.getTime() - (24 * 60 * 60 * 1000));
  const oneHourBefore = new Date(sessionStart.getTime() - (60 * 60 * 1000));

  const now = new Date();

  // Schedule 24-hour reminder for student
  if (twentyFourHoursBefore > now) {
    const delay24h = twentyFourHoursBefore.getTime() - now.getTime();

    setTimeout(async () => {
      try {
        // Send to student
        await send24HourReminder(enrollmentData);
        console.log(`📧 24-hour student reminder sent for enrollment ${enrollmentData.enrollment_id}`);

        // Send to instructor if email available
        if (enrollmentData.instructor_email) {
          await sendInstructor24HourReminder(enrollmentData);
          console.log(`📧 24-hour instructor reminder sent for session ${enrollmentData.session_title}`);
        }
      } catch (error) {
        console.error(`❌ Failed to send 24-hour reminders for enrollment ${enrollmentData.enrollment_id}:`, error);
      }
    }, delay24h);
  }

  // Schedule 1-hour reminder for student
  if (oneHourBefore > now) {
    const delay1h = oneHourBefore.getTime() - now.getTime();

    setTimeout(async () => {
      try {
        // Send to student
        await send1HourReminder(enrollmentData);
        console.log(`📧 1-hour student reminder sent for enrollment ${enrollmentData.enrollment_id}`);

        // Send to instructor if email available
        if (enrollmentData.instructor_email) {
          await sendInstructor1HourReminder(enrollmentData);
          console.log(`📧 1-hour instructor reminder sent for session ${enrollmentData.session_title}`);
        }
      } catch (error) {
        console.error(`❌ Failed to send 1-hour reminders for enrollment ${enrollmentData.enrollment_id}:`, error);
      }
    }, delay1h);
  }
};

/**
 * Send 24-hour reminder email
 * @param {Object} enrollmentData - Enrollment data
 */
const send24HourReminder = async (enrollmentData) => {
  const templateData = {
    studentName: enrollmentData.student_name,
    sessionTitle: enrollmentData.session_title,
    sessionDate: new Date(enrollmentData.session_start).toLocaleDateString(),
    sessionTime: new Date(enrollmentData.session_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    roomName: enrollmentData.room_name,
    instructorName: enrollmentData.instructor_name,
  };

  const { subject, html } = get24HourReminderTemplate(templateData);

  await sendEmail({
    to: enrollmentData.student_email,
    subject,
    html,
  });
};

/**
 * Send 1-hour reminder email
 * @param {Object} enrollmentData - Enrollment data
 */
const send1HourReminder = async (enrollmentData) => {
  const templateData = {
    studentName: enrollmentData.student_name,
    sessionTitle: enrollmentData.session_title,
    sessionDate: new Date(enrollmentData.session_start).toLocaleDateString(),
    sessionTime: new Date(enrollmentData.session_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    roomName: enrollmentData.room_name,
    instructorName: enrollmentData.instructor_name,
  };

  const { subject, html } = get1HourReminderTemplate(templateData);

  await sendEmail({
    to: enrollmentData.student_email,
    subject,
    html,
  });
};

/**
 * Send instructor notification (when student enrolls)
 * @param {Object} enrollmentData - Enrollment data
 */
const sendInstructorNotification = async (enrollmentData) => {
  try {
  const subject = `👥 New Student Enrollment: ${enrollmentData.session_title}`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>New Student Enrollment</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
        .student-info { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
        .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>👥 New Enrollment</h1>
          <h2>Student Joined Your Session!</h2>
        </div>

        <div class="content">
          <p>Hi <strong>${enrollmentData.instructor_name}</strong>,</p>

          <p>A new student has enrolled in your session:</p>

          <div class="student-info">
            <h3>${enrollmentData.session_title}</h3>
            <p><strong>👤 Student:</strong> ${enrollmentData.student_name}</p>
            <p><strong>📧 Email:</strong> ${enrollmentData.student_email}</p>
            <p><strong>📅 Date:</strong> ${new Date(enrollmentData.session_start).toLocaleDateString()}</p>
            <p><strong>🕐 Time:</strong> ${new Date(enrollmentData.session_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
            <p><strong>🏢 Room:</strong> ${enrollmentData.room_name}</p>
          </div>

          <p>The student will receive automated reminder emails at 24 hours and 1 hour before the session.</p>

          <p>Best regards,<br>Maverick Nursing Center System</p>
        </div>

        <div class="footer">
          <p>Maverick Nursing Center - Healthcare Simulation Excellence</p>
        </div>
      </div>
    </body>
    </html>
  `;

  await sendEmail({
    to: enrollmentData.instructor_email,
    subject,
    html,
  });
  } catch (error) {
    console.error('❌ Instructor notification failed:', error);
  }
};

/**
 * Send 24-hour reminder email to instructor
 * @param {Object} enrollmentData - Enrollment data
 */
const sendInstructor24HourReminder = async (enrollmentData) => {
  const subject = `⏰ 24-Hour Reminder: ${enrollmentData.session_title} Tomorrow`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>24-Hour Instructor Reminder</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
        .session-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #4f46e5; }
        .preparation { background: #e0f2fe; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        .highlight { color: #4f46e5; font-weight: bold; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>⏰ Session Reminder</h1>
          <h2>Your Session is Tomorrow!</h2>
        </div>

        <div class="content">
          <p>Hi <strong>${enrollmentData.instructor_name}</strong>,</p>

          <p>This is a reminder that your simulation session is scheduled for <strong>tomorrow</strong>.</p>

          <div class="session-details">
            <h3>${enrollmentData.session_title}</h3>
            <p><strong>📅 Date:</strong> ${new Date(enrollmentData.session_start).toLocaleDateString()}</p>
            <p><strong>🕐 Time:</strong> ${new Date(enrollmentData.session_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
            <p><strong>🏢 Room:</strong> ${enrollmentData.room_name}</p>
          </div>

          <div class="preparation">
            <h4>📋 Pre-Session Checklist:</h4>
            <ul>
              <li>✅ Verify all equipment is ready and functional</li>
              <li>✅ Review student enrollment list and materials</li>
              <li>✅ Prepare session objectives and scenarios</li>
              <li>✅ Ensure room is set up and accessible</li>
              <li>✅ Check emergency equipment and procedures</li>
            </ul>
          </div>

          <p>You'll receive one final reminder 1 hour before the session.</p>

          <p class="highlight">Prepare to deliver an exceptional learning experience! 📚🏆</p>
        </div>

        <div class="footer">
          <p>Maverick Nursing Center - Healthcare Simulation Excellence</p>
        </div>
      </div>
    </body>
    </html>
  `;

  await sendEmail({
    to: enrollmentData.instructor_email,
    subject,
    html,
  });
};

/**
 * Send 1-hour reminder email to instructor
 * @param {Object} enrollmentData - Enrollment data
 */
const sendInstructor1HourReminder = async (enrollmentData) => {
  const subject = `🚨 Final Reminder: ${enrollmentData.session_title} in 1 Hour!`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>1-Hour Instructor Reminder</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
        .session-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #dc2626; }
        .urgent { background: #fef2f2; border: 2px solid #dc2626; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center; }
        .countdown { font-size: 24px; font-weight: bold; color: #dc2626; margin: 10px 0; }
        .checklist { background: #f0f9ff; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        .highlight { color: #dc2626; font-weight: bold; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🚨 FINAL REMINDER</h1>
          <h2>Your Session Starts in 1 Hour!</h2>
        </div>

        <div class="content">
          <p>Hi <strong>${enrollmentData.instructor_name}</strong>,</p>

          <div class="urgent">
            <div class="countdown">⏰ 1 HOUR REMAINING ⏰</div>
            <strong>Your simulation session begins soon!</strong>
          </div>

          <div class="session-details">
            <h3>${enrollmentData.session_title}</h3>
            <p><strong>📅 Date:</strong> ${new Date(enrollmentData.session_start).toLocaleDateString()}</p>
            <p><strong>🕐 Time:</strong> ${new Date(enrollmentData.session_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
            <p><strong>🏢 Room:</strong> ${enrollmentData.room_name}</p>
          </div>

          <div class="checklist">
            <h4>🏥 Final Session Preparation:</h4>
            <ul>
              <li>🏃‍♂️ Head to the simulation center now</li>
              <li>📝 Do a final equipment check</li>
              <li>👥 Greet arriving students and verify attendance</li>
              <li>📱 Ensure all monitoring systems are operational</li>
              <li>🩺 Review emergency protocols one final time</li>
            </ul>
          </div>

          <p>You're about to facilitate an important learning experience. Make it count!</p>

          <p class="highlight">Time to inspire the next generation of nurses! 🌟🏥</p>
        </div>

        <div class="footer">
          <p>Maverick Nursing Center - Healthcare Simulation Excellence</p>
        </div>
      </div>
    </body>
    </html>
  `;

  await sendEmail({
    to: enrollmentData.instructor_email,
    subject,
    html,
  });
};

module.exports = {
  scheduleReminderEmails,
  sendInstructorNotification,
  sendInstructor24HourReminder,
  sendInstructor1HourReminder,
};
