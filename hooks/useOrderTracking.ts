import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import Constants from 'expo-constants';

/** Match CartContext / device LAN — not only localhost */
function getSocketBaseUrl(): string {
  const env = (process.env.EXPO_PUBLIC_API_URL as string | undefined)?.replace?.(
    /\/$/,
    '',
  );
  if (env) return env;
  const host =
    Constants?.expoGoConfig?.debuggerHost?.split?.(':')?.[0] ||
    Constants?.expoConfig?.hostUri?.split?.(':')?.[0];
  if (host) return `http://${host}:4000`;
  return 'http://localhost:4000';
}

export const useOrderTracking = (orderId: string) => {
  const [status, setStatus] = useState<string>('');

  useEffect(() => {
    if (!orderId) return;

    const base = getSocketBaseUrl();
    const socket = io(base, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
    });

    socket.on('connect', () => {
      socket.emit('join_order', orderId);
    });

    socket.on('order_status', (data: { status?: string }) => {
      if (data?.status) setStatus(data.status);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [orderId]);

  return { status };
};
