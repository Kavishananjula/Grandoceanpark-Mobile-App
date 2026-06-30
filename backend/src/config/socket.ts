import { Server, Socket } from 'socket.io';

export const setupSocket = (io: Server) => {
  io.on('connection', (socket: Socket) => {
    console.log(`📡 Socket connected: ${socket.id}`);

    // ── Restaurant admin joins their room
    socket.on('join_restaurant', (restaurantId: string) => {
      socket.join(`restaurant:${restaurantId}`);
      socket.join(`kitchen:${restaurantId}`);
      console.log(`🏪 Admin joined restaurant room: ${restaurantId}`);
    });

    // ── Customer joins order tracking room
    socket.on('join_order', (orderId: string) => {
      socket.join(`order:${orderId}`);
    });

    // ── Super admin room
    socket.on('join_super_admin', () => {
      socket.join('super_admin');
    });

    // ── Table session room
    socket.on('join_session', (sessionId: string) => {
      socket.join(`session:${sessionId}`);
    });

    // ── Table status update (restaurant → all)
    socket.on('table_status_change', (data: {
      restaurantId: string;
      tableId: string;
      tableNumber: number;
      status: string;
    }) => {
      io.to(`restaurant:${data.restaurantId}`).emit('table_updated', data);
    });

    socket.on('disconnect', () => {
      console.log(`📡 Socket disconnected: ${socket.id}`);
    });
  });
};

// Helper: Emit to restaurant
export const emitToRestaurant = (
  io: Server,
  restaurantId: string,
  event: string,
  data: any
) => {
  io.to(`restaurant:${restaurantId}`).emit(event, data);
};

// Helper: Emit to order tracking
export const emitToOrder = (
  io: Server,
  orderId: string,
  event: string,
  data: any
) => {
  io.to(`order:${orderId}`).emit(event, data);
};

// Helper: Emit to super admin
export const emitToSuperAdmin = (io: Server, event: string, data: any) => {
  io.to('super_admin').emit(event, data);
};
