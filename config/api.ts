import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { io } from 'socket.io-client';

const API_HOST = (() => {
  const raw = String(process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/$/, '');
  if (!raw) return 'http://localhost:4000';
  if (/^https?:\/\/localhost:4001$/i.test(raw)) return 'http://localhost:4000';
  if (/^https?:\/\/localhost:4003$/i.test(raw)) return 'http://localhost:4000';
  return raw;
})();

export const apiClient = axios.create({
  baseURL: `${API_HOST}/api`,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Auto-attach token
apiClient.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('customerToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle errors
apiClient.interceptors.response.use(
  (res) => res.data,
  async (error) => {
    if (error.response?.status === 401) {
      await AsyncStorage.multiRemove(['customerToken', 'authData']);
    }
    return Promise.reject(error.response?.data?.error || 'Network error');
  }
);

// ─── API Methods ──────────────────────────────────────────────────
export const API = {
  // Auth
  sendOTP: (phone: string, name?: string) => apiClient.post('/auth/otp/send', { phone, name }),
  verifyOTP: (phone: string, otp: string) => apiClient.post('/auth/otp/verify', { phone, otp }),
  getMe: () => apiClient.get('/auth/me'),
  updateProfile: (data: {
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
  }) => apiClient.put('/auth/profile', data),
  updateSettings: (data: {
    notificationsEnabled?: boolean;
    privacyPolicyAccepted?: boolean;
  }) => apiClient.put('/auth/settings', data),
  changePassword: (data: { currentPassword?: string; newPassword: string }) =>
    apiClient.put('/auth/password', data),

  // Restaurants & Menu
  getRestaurantBySlug: (slug: string) =>
    apiClient.get(`/restaurants/slug/${encodeURIComponent(slug)}`),
  getRestaurants: () => apiClient.get('/restaurants'),
  getRestaurantMenu: (id: string) => apiClient.get(`/restaurants/${id}/menu`),
  getSpecialOffers: (restaurantId: string) =>
    apiClient.get(`/restaurants/${restaurantId}/special-offers`),

  // Orders
  placeOrder: (data: any) => apiClient.post('/orders', data),
  getOrders: (params?: {
    page?: number;
    tab?: 'pending' | 'completed' | 'canceled';
    restaurantId?: string;
  }) => {
    const q = new URLSearchParams();
    if (params?.page) q.set('page', String(params.page));
    if (params?.tab) q.set('tab', params.tab);
    if (params?.restaurantId) q.set('restaurantId', params.restaurantId);
    const qs = q.toString();
    return apiClient.get(`/orders${qs ? `?${qs}` : ''}`);
  },
  trackOrder: (orderId: string) => apiClient.get(`/orders/${orderId}/track`),

  // Dine-In
  scanQR: (qrCode: string) => apiClient.post('/mobile/tables/scan', { qrCode }),
  startSession: (tableId: string, paxCount?: number) => apiClient.post('/mobile/tables/session/start', { tableId, paxCount }),
  requestBill: (sessionId: string) => apiClient.post(`/mobile/tables/session/${sessionId}/bill`),
};

// ─── Socket.IO Client ─────────────────────────────────────────────
let socket: any = null;

export const getSocket = () => {
  if (!socket) {
    socket = io(API_HOST, {
      transports: ['websocket'],
      reconnection: true,
    });
  }
  return socket;
};

export const onOrderStatus = (callback: (data: any) => void) => {
  const s = getSocket();
  s.on('order_status', callback);
  return () => s.off('order_status', callback);
};
