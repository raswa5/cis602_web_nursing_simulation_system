/**
 * Maverick Nursing Center - Email Configuration
 * Handles all email sending functionality using Gmail SMTP
 *
 * Setup Instructions:
 * 1. Enable 2-Factor Authentication on your Gmail account
 * 2. Generate an App Password: https://support.google.com/accounts/answer/185833
 * 3. Add EMAIL_USER and EMAIL_PASS to your .env file
 */

const nodemailer = require('nodemailer');

// Create reusable transporter object using Gmail SMTP
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.EMAIL_PORT) || 587,
  secure: process.env.EMAIL_SECURE === 'true', // true for 465, false for other ports
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS, // App-specific password, not regular password
  },
});

/**
 * Verify email configuration
 * @returns {Promise<boolean>} True if configuration is valid
 */
const verifyEmailConfig = async () => {
  try {
    // Check if email credentials are configured
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.log('📧 Email service not configured (missing credentials)');
      return false;
    }

    await transporter.verify();
    console.log('📧 Email service is ready');
    return true;
  } catch (error) {
    console.error('❌ Email service configuration error:', error.message);
    console.log('📧 Email notifications will be disabled');
    return false;
  }
};

/**
 * Send an email
 * @param {Object} options - Email options
 * @param {string} options.to - Recipient email
 * @param {string} options.subject - Email subject
 * @param {string} options.html - HTML content
 * @param {string} options.text - Plain text content (optional)
 * @returns {Promise<Object>} Send result
 */
const sendEmail = async ({ to, subject, html, text }) => {
  try {
    // Check if email is configured
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.log('📧 Email not sent - service not configured');
      return { success: false, reason: 'not_configured' };
    }

    const mailOptions = {
      from: process.env.EMAIL_FROM || `"${process.env.APP_NAME}" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
      text,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('📧 Email sent successfully:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Email send error:', error.message);
    return { success: false, error: error.message };
  }
};

module.exports = {
  transporter,
  verifyEmailConfig,
  sendEmail,
};
