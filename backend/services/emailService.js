const nodemailer = require('nodemailer');

let transporter = null;

const getTransporter = async () => {
  if (transporter) return transporter;

  // Check if SMTP is configured in .env
  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_PORT === '465',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
    console.log('Nodemailer: Configured using environment variables');
    return transporter;
  }

  // Fallback: Create Ethereal test SMTP account (requires internet, bypassed or simulated)
  try {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass
      }
    });
    console.log('Nodemailer: Created Ethereal test email account');
    console.log(`Test user: ${testAccount.user}`);
    console.log(`Test pass: ${testAccount.pass}`);
    return transporter;
  } catch (error) {
    console.log('Nodemailer: Could not create Ethereal account. Using Console Logger fallback.');
    transporter = {
      sendMail: async (mailOptions) => {
        console.log('\n===== LOGGED EMAIL (CONSOLE FALLBACK) =====');
        console.log(`To: ${mailOptions.to}`);
        console.log(`Subject: ${mailOptions.subject}`);
        console.log(`Body: ${mailOptions.text}`);
        console.log('============================================\n');
        return { messageId: 'console-fallback-' + Date.now(), previewUrl: null };
      }
    };
    return transporter;
  }
};

const sendVerificationEmail = async (email, token) => {
  const t = await getTransporter();
  const verificationLink = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/verify-email/${token}`;
  
  const mailOptions = {
    from: '"Pizza House" <no-reply@pizzahouse.com>',
    to: email,
    subject: 'Verify Your Email - Pizza House',
    text: `Welcome to Pizza House! Please verify your email by clicking the link: ${verificationLink}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px;">
        <h2 style="color: #ff5722; text-align: center;">Pizza House Email Verification</h2>
        <p>Thank you for signing up! We're excited to have you on board.</p>
        <p>To get started ordering delicious, customized pizzas, please verify your email by clicking the button below:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${verificationLink}" style="background-color: #ff5722; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold;">Verify Email Address</a>
        </div>
        <p>If you did not request this, you can safely ignore this email.</p>
        <hr style="border: 0; border-top: 1px solid #eee;">
        <p style="font-size: 12px; color: #888; text-align: center;">Pizza House Inc. 123 Cheese St, Dough City</p>
      </div>
    `
  };

  const info = await t.sendMail(mailOptions);
  console.log(`Verification email sent to: ${email}`);
  if (info.messageId && !info.messageId.startsWith('console')) {
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) console.log(`Preview Verification Email: ${previewUrl}`);
  }
  return info;
};

const sendResetPasswordEmail = async (email, token) => {
  const t = await getTransporter();
  const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password/${token}`;
  
  const mailOptions = {
    from: '"Pizza House" <no-reply@pizzahouse.com>',
    to: email,
    subject: 'Password Reset Request - Pizza House',
    text: `You requested a password reset. Please click on the link to reset your password: ${resetLink}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px;">
        <h2 style="color: #ff5722; text-align: center;">Pizza House Password Reset</h2>
        <p>You are receiving this email because you (or someone else) requested a password reset for your account.</p>
        <p>Please click the button below to complete the reset process within 1 hour:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetLink}" style="background-color: #ff5722; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; font-weight: bold;">Reset Password</a>
        </div>
        <p>If you did not request this, please ignore this email and your password will remain unchanged.</p>
        <hr style="border: 0; border-top: 1px solid #eee;">
        <p style="font-size: 12px; color: #888; text-align: center;">Pizza House Inc. 123 Cheese St, Dough City</p>
      </div>
    `
  };

  const info = await t.sendMail(mailOptions);
  console.log(`Password reset email sent to: ${email}`);
  if (info.messageId && !info.messageId.startsWith('console')) {
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) console.log(`Preview Password Reset Email: ${previewUrl}`);
  }
  return info;
};

const sendLowStockAlert = async (lowStockIngredients) => {
  const t = await getTransporter();
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@pizzahouse.com';
  
  const listItems = lowStockIngredients
    .map(ing => `<li style="margin: 8px 0; color: #d32f2f;"><strong>${ing.name}</strong> (${ing.type}): Stock is ${ing.stock} (Threshold: ${ing.threshold})</li>`)
    .join('');

  const mailOptions = {
    from: '"Pizza House System" <system@pizzahouse.com>',
    to: adminEmail,
    subject: '⚠️ INVENTORY ALERT: Low Stock Warning',
    text: `The following ingredients have fallen below the stock threshold:\n\n` + 
          lowStockIngredients.map(ing => `- ${ing.name} (${ing.type}): Stock ${ing.stock} (Threshold ${ing.threshold})`).join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ffd54f; border-radius: 10px; background-color: #fffde7;">
        <h2 style="color: #f57c00; text-align: center;">⚠️ Low Stock Alert</h2>
        <p>The following items in the inventory have fallen below their threshold level after recent orders:</p>
        <ul style="padding-left: 20px;">
          ${listItems}
        </ul>
        <p>Please restock these items soon in the Admin Panel to ensure continuous custom pizza options.</p>
        <hr style="border: 0; border-top: 1px solid #ffd54f;">
        <p style="font-size: 12px; color: #888; text-align: center;">Pizza House System Monitor</p>
      </div>
    `
  };

  const info = await t.sendMail(mailOptions);
  console.log(`Low-stock notification sent to admin: ${adminEmail}`);
  if (info.messageId && !info.messageId.startsWith('console')) {
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) console.log(`Preview Alert Email: ${previewUrl}`);
  }
  return info;
};

module.exports = {
  sendVerificationEmail,
  sendResetPasswordEmail,
  sendLowStockAlert
};
