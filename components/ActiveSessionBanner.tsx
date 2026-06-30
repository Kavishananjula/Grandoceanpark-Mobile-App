import React, { useRef, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Animated, Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCart } from '../context/CartContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Format time ──────────────────────────────────────────────────
const formatDuration = (secs: number): string => {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) {
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

const formatPrepTimeLeft = (
  placedAt: Date,
  estimatedMins: number
): { text: string; isOverdue: boolean } => {
  const now = new Date();
  const elapsed = (now.getTime() - placedAt.getTime()) / 1000 / 60;
  const left = estimatedMins - elapsed;

  if (left <= 0) {
    return { text: 'Should be ready!', isOverdue: true };
  }
  return {
    text: `~${Math.ceil(left)} min${Math.ceil(left) !== 1 ? 's' : ''}`,
    isOverdue: false,
  };
};

const getStatusConfig = (status: string) => {
  switch (status) {
    case 'pending':
      return { label: 'Sent to Kitchen', color: '#FF9800', icon: 'time-outline', gradient: ['#FF9800', '#FFB74D'] };
    case 'accepted':
      return { label: 'Order Accepted', color: '#2196F3', icon: 'thumbs-up-outline', gradient: ['#2196F3', '#42A5F5'] };
    case 'preparing':
      return { label: 'Being Prepared', color: '#FF7A3C', icon: 'restaurant-outline', gradient: ['#FF7A3C', '#FF9347'] };
    case 'ready':
      return { label: 'Ready to Serve!', color: '#9C27B0', icon: 'checkmark-circle-outline', gradient: ['#9C27B0', '#BA68C8'] };
    case 'served':
      return { label: 'Served ✓', color: '#4CAF50', icon: 'checkmark-done', gradient: ['#4CAF50', '#66BB6A'] };
    default:
      return { label: 'Processing...', color: '#9E9E9E', icon: 'ellipsis-horizontal', gradient: ['#9E9E9E', '#BDBDBD'] };
  }
};

// ══════════════════════════════════════════════════════════════════
// ACTIVE SESSION BANNER
// ══════════════════════════════════════════════════════════════════
export const ActiveSessionBanner: React.FC = () => {
  const router = useRouter();
  const {
    activeSession, sessionDurationSecs, isSessionActive,
    latestOrder, currentOrderStatus, sessionTotal,
    orderType,
  } = (useCart() as any); // Cast for initial build if context not updated yet

  const slideAnim = useRef(new Animated.Value(-120)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isSessionActive) {
      Animated.spring(slideAnim, {
        toValue: 0, friction: 8, tension: 60, useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: -120, duration: 300, useNativeDriver: true,
      }).start();
    }
  }, [isSessionActive]);

  useEffect(() => {
    // Pulse when order is ready
    if (currentOrderStatus === 'ready') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.02, duration: 500, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }

    // Glow for live dot
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, [currentOrderStatus]);

  if (!isSessionActive || !activeSession) return null;

  const statusConfig = currentOrderStatus
    ? getStatusConfig(currentOrderStatus)
    : getStatusConfig('pending');

  const prepInfo = latestOrder
    ? formatPrepTimeLeft(new Date(latestOrder.placedAt), latestOrder.estimatedMins)
    : null;

  return (
    <Animated.View
      style={[
        bannerStyles.wrapper,
        { transform: [{ translateY: slideAnim }, { scale: pulseAnim }] },
      ]}
    >
      <TouchableOpacity
        onPress={() => router.push('/track' as any)}
        activeOpacity={0.92}
      >
        <LinearGradient
          colors={['#0D1B2A', '#1B2A3B', '#203A43']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={bannerStyles.banner}
        >
          {/* Background decorations */}
          <View style={bannerStyles.bgCircle1} />
          <View style={bannerStyles.bgCircle2} />

          {/* LEFT: Table + Session info */}
          <View style={bannerStyles.left}>
            {/* Table badge */}
            <LinearGradient
              colors={['#11998e', '#38ef7d']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={bannerStyles.tableBadge}
            >
              <Text style={bannerStyles.tableWord}>TBL</Text>
              <Text style={bannerStyles.tableNum}>
                {activeSession.tableNumber}
              </Text>
            </LinearGradient>

            {/* Info */}
            <View style={bannerStyles.info}>
              {/* Live + Timer row */}
              <View style={bannerStyles.timerRow}>
                <View style={bannerStyles.liveDotWrapper}>
                  <Animated.View
                    style={[
                      bannerStyles.liveDotPulse,
                      { opacity: glowAnim },
                    ]}
                  />
                  <View style={bannerStyles.liveDot} />
                </View>
                <Text style={bannerStyles.liveText}>LIVE</Text>
                <Text style={bannerStyles.timerText}>
                  ⏱ {formatDuration(sessionDurationSecs)}
                </Text>
              </View>

              {/* Order status */}
              {latestOrder && (
                <View style={bannerStyles.statusRow}>
                  <Ionicons
                    name={statusConfig.icon as any}
                    size={12}
                    color={statusConfig.color}
                  />
                  <Text style={[bannerStyles.statusText, { color: statusConfig.color }]}>
                    {statusConfig.label}
                  </Text>
                  {prepInfo && !prepInfo.isOverdue && (
                    <>
                      <Text style={bannerStyles.statusDot}>•</Text>
                      <Text style={bannerStyles.prepText}>
                        Ready in {prepInfo.text}
                      </Text>
                    </>
                  )}
                  {prepInfo?.isOverdue && (
                    <Text style={bannerStyles.overdueText}>
                      • {prepInfo.text}
                    </Text>
                  )}
                </View>
              )}

              {/* Orders count */}
              <Text style={bannerStyles.ordersText}>
                {activeSession.orders.length} order{activeSession.orders.length !== 1 ? 's' : ''} •
                LKR {sessionTotal.toLocaleString()} total
              </Text>
            </View>
          </View>

          {/* RIGHT: Actions */}
          <View style={bannerStyles.right}>
            {/* Add more */}
            <TouchableOpacity
              style={bannerStyles.addMoreBtn}
              onPress={() => router.push('/menu')}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={['#11998e', '#38ef7d']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={bannerStyles.addMoreGrad}
              >
                <Ionicons name="add" size={14} color="#FFFFFF" />
                <Text style={bannerStyles.addMoreText}>Add</Text>
              </LinearGradient>
            </TouchableOpacity>

            {/* Arrow */}
            <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.5)" />
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
};

const bannerStyles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: '#11998e',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 10,
    zIndex: 50,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
    overflow: 'hidden',
  },
  bgCircle1: {
    position: 'absolute', width: 120, height: 120,
    borderRadius: 60, backgroundColor: 'rgba(56,239,125,0.06)',
    top: -30, right: -30,
  },
  bgCircle2: {
    position: 'absolute', width: 60, height: 60,
    borderRadius: 30, backgroundColor: 'rgba(17,153,142,0.06)',
    bottom: -10, left: 80,
  },
  left: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  tableBadge: {
    width: 52, height: 52, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#11998e', shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3, shadowRadius: 6, elevation: 4,
  },
  tableWord: {
    fontSize: 7, fontWeight: '800', color: 'rgba(255,255,255,0.75)',
    letterSpacing: 1.2, textTransform: 'uppercase',
  },
  tableNum: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', lineHeight: 24 },
  info: { flex: 1, gap: 3 },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDotWrapper: {
    width: 12, height: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  liveDotPulse: {
    position: 'absolute', width: 12, height: 12,
    borderRadius: 6, backgroundColor: 'rgba(56,239,125,0.5)',
  },
  liveDot: {
    width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#38ef7d',
  },
  liveText: {
    fontSize: 9, fontWeight: '800', color: '#38ef7d',
    letterSpacing: 1,
  },
  timerText: {
    fontSize: 12, fontWeight: '700', color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statusText: { fontSize: 11, fontWeight: '700' },
  statusDot: { fontSize: 10, color: 'rgba(255,255,255,0.4)' },
  prepText: { fontSize: 10, color: 'rgba(255,255,255,0.7)', fontWeight: '500' },
  overdueText: { fontSize: 10, color: '#4CAF50', fontWeight: '700' },
  ordersText: { fontSize: 10, color: 'rgba(255,255,255,0.55)', marginTop: 1 },
  right: { alignItems: 'center', gap: 6 },
  addMoreBtn: { borderRadius: 10, overflow: 'hidden' },
  addMoreGrad: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10,
  },
  addMoreText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
});
