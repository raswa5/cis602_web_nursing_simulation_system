// HTML email templates; each returns { subject, html }.

const APP_NAME = process.env.APP_NAME || 'Nursing_simulation_system';
const WEBSITE_URL = process.env.WEBSITE_DOMAIN || 'http://localhost:3000';

const getSignupConfirmationTemplate = (data) => {
  const subject = `✅ Enrollment Confirmed: ${data.sessionTitle}`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Enrollment Confirmation</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
        .session-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
        .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        .highlight { color: #667eea; font-weight: bold; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🏥 ${APP_NAME}</h1>
          <h2>Enrollment Confirmed!</h2>
        </div>

        <div class="content">
          <p>Hi <strong>${data.studentName}</strong>,</p>

          <p>Great news! Your enrollment has been confirmed for the following session:</p>

          <div class="session-details">
            <h3>${data.sessionTitle}</h3>
            <p><strong>📅 Date:</strong> ${data.sessionDate}</p>
            <p><strong>🕐 Time:</strong> ${data.sessionTime}</p>
            <p><strong>🏢 Room:</strong> ${data.roomName}</p>
            <p><strong>👨‍⚕️ Instructor:</strong> ${data.instructorName}</p>
          </div>

          <p><strong>What to expect:</strong></p>
          <ul>
            <li>Arrive 15 minutes early for check-in</li>
            <li>Bring your student ID and required materials</li>
            <li>Come prepared and ready to learn!</li>
          </ul>

          <p>You'll receive reminder emails 24 hours and 1 hour before the session.</p>

          <p>If you need to cancel or have questions, please contact us at your earliest convenience.</p>

          <p class="highlight">See you at the simulation! 💉📚</p>
        </div>

        <div class="footer">
          <p>${APP_NAME} - Healthcare Simulation Excellence</p>
          <p>If you have any questions, contact us at support@mavericknursing.com</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return { subject, html };
};

const get24HourReminderTemplate = (data) => {
  const subject = `⏰ 24-Hour Reminder: ${data.sessionTitle} Tomorrow`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>24-Hour Session Reminder</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
        .session-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f5576c; }
        .urgent { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 8px; margin: 20px 0; }
        .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        .highlight { color: #f5576c; font-weight: bold; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>⏰ 24-Hour Reminder</h1>
          <h2>Your Session is Tomorrow!</h2>
        </div>

        <div class="content">
          <p>Hi <strong>${data.studentName}</strong>,</p>

          <div class="urgent">
            <strong>🚨 REMINDER:</strong> Your nursing simulation session is scheduled for <strong>tomorrow</strong>!
          </div>

          <div class="session-details">
            <h3>${data.sessionTitle}</h3>
            <p><strong>📅 Date:</strong> ${data.sessionDate}</p>
            <p><strong>🕐 Time:</strong> ${data.sessionTime}</p>
            <p><strong>🏢 Room:</strong> ${data.roomName}</p>
            <p><strong>👨‍⚕️ Instructor:</strong> ${data.instructorName}</p>
          </div>

          <p><strong>Don't forget to:</strong></p>
          <ul>
            <li>✅ Review session materials beforehand</li>
            <li>✅ Bring your student ID</li>
            <li>✅ Arrive 15 minutes early</li>
            <li>✅ Wear comfortable, professional attire</li>
          </ul>

          <p>You'll receive one final reminder 1 hour before the session.</p>

          <p class="highlight">Get ready for an amazing learning experience! 📚💪</p>
        </div>

        <div class="footer">
          <p>${APP_NAME} - Healthcare Simulation Excellence</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return { subject, html };
};

const get1HourReminderTemplate = (data) => {
  const subject = `🚨 Final Reminder: ${data.sessionTitle} in 1 Hour!`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>1-Hour Session Reminder</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #ff6b6b 0%, #ee5a24 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
        .session-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #ff6b6b; }
        .urgent { background: #ffeaa7; border: 2px solid #d63031; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center; }
        .countdown { font-size: 24px; font-weight: bold; color: #d63031; margin: 10px 0; }
        .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
        .highlight { color: #ff6b6b; font-weight: bold; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🚨 FINAL REMINDER</h1>
          <h2>Your Session Starts in 1 Hour!</h2>
        </div>

        <div class="content">
          <p>Hi <strong>${data.studentName}</strong>,</p>

          <div class="urgent">
            <div class="countdown">⏰ 1 HOUR REMAINING ⏰</div>
            <strong>Your nursing simulation session begins soon!</strong>
          </div>

          <div class="session-details">
            <h3>${data.sessionTitle}</h3>
            <p><strong>📅 Date:</strong> ${data.sessionDate}</p>
            <p><strong>🕐 Time:</strong> ${data.sessionTime}</p>
            <p><strong>🏢 Room:</strong> ${data.roomName}</p>
            <p><strong>👨‍⚕️ Instructor:</strong> ${data.instructorName}</p>
          </div>

          <p><strong>Final preparations:</strong></p>
          <ul>
            <li>🏃‍♀️ Head to the nursing center now</li>
            <li>📝 Complete any pre-session checklists</li>
            <li>🤝 Check in with your instructor upon arrival</li>
            <li>📱 Put devices on silent</li>
          </ul>

          <p>We're excited to see you and wish you the best in your simulation!</p>

          <p class="highlight">Break a leg (but not really - safety first!) 🏥🤞</p>
        </div>

        <div class="footer">
          <p>${APP_NAME} - Healthcare Simulation Excellence</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return { subject, html };
};

const getWelcomeEmailTemplate = (data) => {
  const subject = `🏥 Welcome to ${APP_NAME}!`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Welcome to ${APP_NAME}</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 40px 30px; border-radius: 0 0 10px 10px; }
        .welcome-message { background: white; padding: 25px; border-radius: 8px; margin: 25px 0; border-left: 4px solid #667eea; }
        .login-info { background: #e8f4f8; padding: 20px; border-radius: 6px; margin: 25px 0; }
        .portal-link { display: inline-block; background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 15px 0; }
        .footer { text-align: center; margin-top: 40px; color: #666; font-size: 14px; }
        .highlight { color: #667eea; font-weight: bold; }
        h2 { color: #667eea; margin-top: 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🏥 ${APP_NAME}</h1>
          <h2>Welcome Aboard!</h2>
        </div>

        <div class="content">
          <div class="welcome-message">
            <h2>Hi ${data.userName}! 👋</h2>
            <p>Thank you for signing up for the <strong>${APP_NAME}</strong> platform! We're excited to have you join our community of healthcare professionals and students.</p>

            <p>Your account has been successfully created and you can now access our comprehensive simulation training portal.</p>
          </div>

          <div class="login-info">
            <h3>🚀 Ready to Get Started?</h3>
            <p>You can now log in to your account using the portal:</p>

            <div style="text-align: center; margin: 20px 0;">
              <a href="${WEBSITE_URL}/" class="portal-link">
                🌐 Access Portal
              </a>
            </div>

            <p>Use the email address and password you registered with to log in.</p>
          </div>

          <div class="welcome-message">
            <h3>What You Can Do:</h3>
            <ul>
              <li><strong>📅 Browse Sessions:</strong> View available simulation training sessions</li>
              <li><strong>🎓 Enroll & Learn:</strong> Register for sessions and track your progress</li>
              <li><strong>👨‍🏫 Faculty Tools:</strong> Create and manage training sessions (if you're an instructor)</li>
              <li><strong>⚙️ Admin Features:</strong> System management tools (if you're an administrator)</li>
            </ul>
          </div>

          <p>If you have any questions or need assistance, please don't hesitate to reach out to our support team.</p>

          <p class="highlight">Welcome to the future of nursing education! 🏥💉</p>
        </div>

        <div class="footer">
          <p>${APP_NAME} - Healthcare Simulation Scheduling Platform for Nursing Students</p>
          <p>This is an automated message. Please do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return { subject, html };
};

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const getTempPasswordEmailTemplate = ({ name, email, role, tempPassword, expiresAt }) => {
  const subject = `Your ${APP_NAME} account`;
  const expires = new Date(expiresAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${subject}</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #1e3a8a; color: white; padding: 24px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #f9fafb; padding: 24px; border-radius: 0 0 8px 8px; }
        .credentials { background: white; padding: 16px; border-radius: 6px; border-left: 4px solid #1e3a8a; margin: 16px 0; }
        .password { font-family: monospace; font-size: 18px; letter-spacing: 1px; }
        .button { display: inline-block; background: #1e3a8a; color: white; padding: 10px 20px; text-decoration: none; border-radius: 6px; }
        .footer { text-align: center; margin-top: 24px; color: #666; font-size: 13px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header"><h2>${APP_NAME}</h2></div>
        <div class="content">
          <p>Hi ${escapeHtml(name)},</p>
          <p>An administrator created a <strong>${escapeHtml(role)}</strong> account for you.</p>
          <div class="credentials">
            <p><strong>Email:</strong> ${escapeHtml(email)}</p>
            <p><strong>Temporary password:</strong> <span class="password">${escapeHtml(tempPassword)}</span></p>
            <p><strong>Expires:</strong> ${expires}</p>
          </div>
          <p>You will be asked to choose a new password the first time you sign in.</p>
          <p style="text-align: center;"><a href="${WEBSITE_URL}/login" class="button">Sign in</a></p>
          <p>If the temporary password has expired, ask an administrator to send a new one.</p>
        </div>
        <div class="footer">
          <p>This is an automated message. Please do not reply.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return { subject, html };
};

module.exports = {
  getSignupConfirmationTemplate,
  get24HourReminderTemplate,
  get1HourReminderTemplate,
  getWelcomeEmailTemplate,
  getTempPasswordEmailTemplate,
};


