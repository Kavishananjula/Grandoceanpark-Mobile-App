import nodemailer from 'nodemailer';

// Configure transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export const emailService = {
  async sendEmail(to: string, subject: string, html: string) {
    try {
      if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
        console.log(`📧 Simulation: Mail not sent (Credentials missing) | To: ${to} | Subject: ${subject}`);
        return;
      }

      await transporter.sendMail({
        from: `"IsuruEats" <${process.env.SMTP_USER}>`,
        to,
        subject,
        html,
      });
      console.log(`📧 Email sent successfully to ${to}`);
    } catch (error) {
      console.error('Email Send Error:', error);
    }
  },

  async sendRestaurantCredentials(data: {
    to: string;
    restaurantName: string;
    username: string;
    password: string;
    dashboardUrl: string;
  }) {
    const html = `
      <div style="font-family: Arial; max-width: 600px; margin: 0 auto; border: 1px solid #eee; border-radius: 20px; overflow: hidden;">
        <div style="background: linear-gradient(#FF9347, #FF7A3C); padding: 30px; text-align: center;">
          <h1 style="color: white; margin: 0;">🍽️ IsuruEats</h1>
          <p style="color: rgba(255,255,255,0.9);">Restaurant Partner Dashboard</p>
        </div>
        
        <div style="padding: 30px; background: #fff;">
          <h2>Welcome to IsuruEats! 🎉</h2>
          <p>Your restaurant <strong>${data.restaurantName}</strong> has been added to our platform.</p>
          
          <div style="background: #f5f5f5; padding: 20px; border-radius: 10px; margin: 20px 0;">
            <h3 style="margin-top: 0;">Your Dashboard Credentials</h3>
            <p><strong>Dashboard URL:</strong> <a href="${data.dashboardUrl}">${data.dashboardUrl}</a></p>
            <p><strong>Username:</strong> ${data.username}</p>
            <p><strong>Password:</strong> <code style="background: #e0e0e0; padding: 4px 8px;">${data.password}</code></p>
            <p style="color: #ff5252; font-size: 12px;">⚠️ Please change your password after first login!</p>
          </div>
          
          <h3>Getting Started:</h3>
          <ol>
            <li>Login to your dashboard</li>
            <li>Add your menu categories and dishes</li>
            <li>Set up your tables and generate QR codes</li>
            <li>Print QR codes and place them on tables</li>
            <li>Start accepting orders!</li>
          </ol>
        </div>
      </div>
    `;

    return this.sendEmail(data.to, `Welcome to IsuruEats - ${data.restaurantName}`, html);
  }
};
