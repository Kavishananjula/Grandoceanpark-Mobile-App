import admin from '../config/firebase';

export const notificationService = {
  /**
   * Send push notification to a specific device token
   */
  async sendToDevice(token: string, title: string, body: string, data?: any) {
    try {
      const message = {
        notification: { title, body },
        token,
        data: data || {},
      };

      // admin is only initialized if serviceAccountKey exists
      // If not, we simulate.
      if (!admin.apps.length) {
        console.log(`📲 Simulation: Push Sent to ${token} | Title: ${title} | Body: ${body}`);
        return;
      }

      const response = await admin.messaging().send(message);
      console.log('Successfully sent push notification:', response);
      return response;
    } catch (error) {
      console.error('Error sending push notification:', error);
    }
  },

  /**
   * Helper to send order status update pushes
   */
  async sendOrderStatusUpdate(token: string, orderNumber: string, status: string) {
    const title = 'Order Update! 🛵';
    const body = `Your order #${orderNumber} is now ${status}.`;
    return this.sendToDevice(token, title, body, { orderNumber, status });
  }
};
