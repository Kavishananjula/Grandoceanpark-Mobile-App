import prisma from '../config/database';
import { sendPushNotification } from '../config/firebase';
import { Server } from 'socket.io';

export const orderService = {
  async updateOrderStatus(
    orderId: string,
    status: string,
    adminId: string,
    io: Server,
    options?: { estimatedTime?: number; note?: string }
  ) {
    const order = await prisma.order.update({
      where: { id: orderId },
      data: { status, estimatedPrepTime: options?.estimatedTime, restaurantNote: options?.note },
      include: { customer: { select: { fcmToken: true } }, restaurant: { select: { name: true } } },
    });

    // 🔔 Socket Update
    io.to(`order:${orderId}`).emit('order_status', { orderId, status });

    // 🔔 FCM Notification
    if (order.customer?.fcmToken) {
      const messages: Record<string, { title: string; body: string }> = {
        accepted: { title: '✅ Order Accepted!', body: `Confirmed by ${order.restaurant.name}` },
        preparing: { title: '🍳 Preparing', body: 'Your food is now being prepared!' },
        ready: { title: '🎉 Ready!', body: 'Your order is ready for pickup/serving.' },
        out_for_delivery: { title: '🛵 On the Way', body: 'Delivery is heading to your location!' },
      };

      if (messages[status]) {
        await sendPushNotification({
          token: order.customer.fcmToken,
          title: messages[status].title,
          body: messages[status].body,
          data: { orderId, screen: 'track' },
        });
      }
    }

    return order;
  },
};
