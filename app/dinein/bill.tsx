import React, { useRef, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, StatusBar, Animated, Platform, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCart } from '../../context/CartContext';

const STATUSBAR_HEIGHT =
  StatusBar.currentHeight || (Platform.OS === 'ios' ? 44 : 0);

const formatTime = (date: Date): string => {
  if (!(date instanceof Date)) date = new Date(date);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export default function DineInBillScreen() {
  const router = useRouter();
  const {
    activeSession, sessionTotal, sessionDurationSecs,
    endSession, customerName,
  } = useCart();

  const [paymentDone, setPaymentDone] = useState(false);

  const headerAnim = useRef(new Animated.Value(0)).current;
  const contentAnim = useRef(new Animated.Value(0)).current;
  const successAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(100, [
      Animated.spring(headerAnim, { toValue: 1, friction: 8, tension: 50, useNativeDriver: true }),
      Animated.timing(contentAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start();
  }, []);

  const handlePayment = async () => {
    Alert.alert(
      'Confirm Payment',
      `Total: LKR ${sessionTotal.toLocaleString()}\n\nPay now?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Pay',
          onPress: async () => {
            setPaymentDone(true);
            Animated.spring(successAnim, {
              toValue: 1, friction: 5, tension: 80, useNativeDriver: true,
            }).start();
            // End session after 3 seconds
            setTimeout(async () => {
              await endSession();
              router.push('/menu');
            }, 3000);
          },
        },
      ]
    );
  };

  if (!activeSession) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text>No active session</Text>
      </View>
    );
  }

  const serviceCharge = Math.round(sessionTotal * 0.05);
  const grandTotal = sessionTotal;

  return (
    <View style={billStyles.screen}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      {/* Header */}
      <Animated.View style={[billStyles.header, { opacity: headerAnim }]}>
        <LinearGradient
          colors={['#0D1B2A', '#1B2A3B']}
          style={billStyles.headerGrad}
        >
          <View style={{ height: STATUSBAR_HEIGHT }} />
          <View style={billStyles.headerRow}>
            <TouchableOpacity onPress={() => router.back()} style={billStyles.backBtn}>
              <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={billStyles.headerCenter}>
              <Text style={billStyles.headerTitle}>Session Bill</Text>
              <Text style={billStyles.headerSub}>
                Table {activeSession.tableNumber} • {activeSession.restaurantName}
              </Text>
            </View>
            <LinearGradient
              colors={['#11998e', '#38ef7d']}
              style={billStyles.tablePill}
            >
              <Text style={billStyles.tablePillNum}>{activeSession.tableNumber}</Text>
            </LinearGradient>
          </View>
        </LinearGradient>
        <View style={billStyles.headerCurve} />
      </Animated.View>

      <ScrollView
        contentContainerStyle={billStyles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity: contentAnim }}>
          {/* Success overlay */}
          {paymentDone && (
            <Animated.View style={[billStyles.successBanner, { transform: [{ scale: successAnim }] }]}>
              <LinearGradient colors={['#4CAF50', '#66BB6A']} style={billStyles.successGrad}>
                <Ionicons name="checkmark-circle" size={56} color="#FFFFFF" />
                <Text style={billStyles.successTitle}>Payment Successful!</Text>
                <Text style={billStyles.successSub}>Thank you for dining with us 🙏</Text>
              </LinearGradient>
            </Animated.View>
          )}

          {/* Bill card */}
          <View style={billStyles.billCard}>
            {/* Header */}
            <View style={billStyles.billHeader}>
              <Text style={billStyles.billRestaurant}>{activeSession.restaurantName}</Text>
              <Text style={billStyles.billTable}>Table {activeSession.tableNumber}</Text>
              <Text style={billStyles.billCustomer}>{customerName || activeSession.customerName}</Text>
              <Text style={billStyles.billDate}>
                {new Date(activeSession.startedAt).toLocaleDateString()} •{' '}
                {formatTime(new Date(activeSession.startedAt))}
              </Text>
              <View style={billStyles.billDividerDashed} />
            </View>

            {/* All orders */}
            {activeSession.orders.map((order, orderIdx) => (
              <View key={order.id} style={billStyles.billOrder}>
                <View style={billStyles.billOrderHeader}>
                  <Text style={billStyles.billOrderTitle}>
                    Order #{orderIdx + 1}
                  </Text>
                  <Text style={billStyles.billOrderTime}>
                    {formatTime(order.placedAt)}
                  </Text>
                </View>
                {order.items.map((item) => (
                  <View key={item.id} style={billStyles.billItem}>
                    <View style={billStyles.billItemLeft}>
                      <Text style={billStyles.billItemEmoji}>{item.image || '🍽️'}</Text>
                      <Text style={billStyles.billItemName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={billStyles.billItemQty}>×{item.quantity}</Text>
                    </View>
                    <Text style={billStyles.billItemPrice}>
                      LKR {(item.price * item.quantity).toLocaleString()}
                    </Text>
                  </View>
                ))}
              </View>
            ))}

            {/* Totals */}
            <View style={billStyles.billDividerDashed} />
            <View style={billStyles.billTotals}>
              <View style={billStyles.billTotalRow}>
                <Text style={billStyles.billTotalLabel}>Total (all orders)</Text>
                <Text style={billStyles.billTotalValue}>
                  LKR {sessionTotal.toLocaleString()}
                </Text>
              </View>
              <View style={billStyles.billTotalRow}>
                <Text style={billStyles.billTotalLabel}>Service Charge (5%)</Text>
                <Text style={billStyles.billTotalValue}>
                  LKR {serviceCharge.toLocaleString()}
                </Text>
              </View>
            </View>
            <View style={billStyles.billDividerSolid} />
            <View style={billStyles.billGrandTotal}>
              <Text style={billStyles.billGrandLabel}>GRAND TOTAL</Text>
              <Text style={billStyles.billGrandValue}>
                LKR {grandTotal.toLocaleString()}
              </Text>
            </View>

            {/* Footer */}
            <View style={billStyles.billFooter}>
              <Text style={billStyles.billFooterText}>
                Thank you for dining at {activeSession.restaurantName}!
              </Text>
              <Text style={billStyles.billFooterSubText}>
                Session: {activeSession.sessionId}
              </Text>
            </View>
          </View>

          {/* Payment buttons */}
          {!paymentDone && (
            <View style={billStyles.payButtons}>
              <TouchableOpacity
                style={billStyles.cashBtn}
                onPress={handlePayment}
                activeOpacity={0.85}
              >
                <Ionicons name="cash-outline" size={18} color="#4CAF50" />
                <Text style={billStyles.cashBtnText}>Pay Cash</Text>
                <Text style={billStyles.cashBtnAmount}>
                  LKR {grandTotal.toLocaleString()}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handlePayment}
                activeOpacity={0.9}
              >
                <LinearGradient
                  colors={['#FF9347', '#FF7A3C']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={billStyles.cardBtn}
                >
                  <View style={billStyles.cardBtnIcon}>
                    <Ionicons name="card" size={18} color="#FF7A3C" />
                  </View>
                  <Text style={billStyles.cardBtnText}>Pay by Card</Text>
                  <View style={billStyles.cardBtnAmount}>
                    <Text style={billStyles.cardBtnCurrency}>LKR</Text>
                    <Text style={billStyles.cardBtnAmountText}>
                      {grandTotal.toLocaleString()}
                    </Text>
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          )}

          <View style={{ height: 60 }} />
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const billStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F6FA' },
  header: { zIndex: 10 },
  headerGrad: { paddingHorizontal: 20, paddingBottom: 16, overflow: 'hidden' },
  headerCurve: {
    position: 'absolute', bottom: -1, left: 0, right: 0,
    height: 16, backgroundColor: '#F5F6FA',
    borderTopLeftRadius: 16, borderTopRightRadius: 16,
  },
  headerRow: {
    flexDirection: 'row', alignItems: 'center',
    gap: 12, marginTop: 12,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center', justifyContent: 'center',
  },
  headerCenter: { flex: 1 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  headerSub: { fontSize: 12, color: 'rgba(255,255,255,0.65)', marginTop: 2 },
  tablePill: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  tablePillNum: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },

  scrollContent: { padding: 16 },

  successBanner: { marginBottom: 16, borderRadius: 20, overflow: 'hidden' },
  successGrad: {
    alignItems: 'center', justifyContent: 'center',
    padding: 32, gap: 10,
  },
  successTitle: { fontSize: 24, fontWeight: '800', color: '#FFFFFF' },
  successSub: { fontSize: 14, color: 'rgba(255,255,255,0.9)' },

  billCard: {
    backgroundColor: '#FFFFFF', borderRadius: 20,
    overflow: 'hidden', marginBottom: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08, shadowRadius: 12, elevation: 5,
  },
  billHeader: { padding: 20, alignItems: 'center', backgroundColor: '#FAFAFA' },
  billRestaurant: { fontSize: 20, fontWeight: '800', color: '#212121', marginBottom: 4 },
  billTable: { fontSize: 14, color: '#757575', marginBottom: 2 },
  billCustomer: { fontSize: 14, color: '#757575', marginBottom: 2 },
  billDate: { fontSize: 12, color: '#BDBDBD', marginBottom: 12 },
  billDividerDashed: {
    width: '100%', height: 1,
    borderStyle: 'dashed', borderWidth: 1, borderColor: '#E0E0E0',
    marginVertical: 8,
  },
  billOrder: { paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  billOrderHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  billOrderTitle: { fontSize: 13, fontWeight: '700', color: '#424242' },
  billOrderTime: { fontSize: 12, color: '#9E9E9E' },
  billItem: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingVertical: 5,
  },
  billItemLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  billItemEmoji: { fontSize: 16 },
  billItemName: { fontSize: 13, color: '#424242', flex: 1 },
  billItemQty: { fontSize: 12, color: '#9E9E9E' },
  billItemPrice: { fontSize: 13, fontWeight: '600', color: '#212121' },

  billTotals: { padding: 16, gap: 8 },
  billTotalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  billTotalLabel: { fontSize: 13, color: '#757575' },
  billTotalValue: { fontSize: 13, fontWeight: '600', color: '#424242' },
  billDividerSolid: {
    height: 2, backgroundColor: '#212121', marginHorizontal: 16, marginVertical: 8,
  },
  billGrandTotal: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 16,
  },
  billGrandLabel: { fontSize: 17, fontWeight: '800', color: '#212121' },
  billGrandValue: { fontSize: 22, fontWeight: '800', color: '#FF7A3C' },
  billFooter: {
    alignItems: 'center', paddingHorizontal: 16, paddingVertical: 16,
    borderTopWidth: 1, borderTopStyle: 'dashed', borderTopColor: '#E0E0E0',
    backgroundColor: '#FAFAFA',
  },
  billFooterText: { fontSize: 13, color: '#9E9E9E', textAlign: 'center' },
  billFooterSubText: { fontSize: 10, color: '#BDBDBD', marginTop: 4 },

  payButtons: { gap: 12, marginBottom: 20 },
  cashBtn: {
    flexDirection: 'row', alignItems: 'center',
    gap: 10, height: 52, borderRadius: 16,
    backgroundColor: '#FFFFFF', paddingHorizontal: 16,
    borderWidth: 1.5, borderColor: '#4CAF50',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 6, elevation: 2,
  },
  cashBtnText: { flex: 1, fontSize: 15, fontWeight: '700', color: '#4CAF50' },
  cashBtnAmount: { fontSize: 15, fontWeight: '700', color: '#4CAF50' },
  cardBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    height: 56, borderRadius: 16, paddingHorizontal: 16,
    shadowColor: '#FF7A3C', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25, shadowRadius: 12, elevation: 8,
  },
  cardBtnIcon: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center', justifyContent: 'center',
  },
  cardBtnText: { flex: 1, fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  cardBtnAmount: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  cardBtnCurrency: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
  cardBtnAmountText: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
});
