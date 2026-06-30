import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  StatusBar,
  Animated,
  Platform,
  TextInput,
  Share,
  Clipboard,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import FooterNav from '../components/FooterNav';
import { useCart } from '../context/CartContext';
import { customerDisplayName } from '../constants/headerDisplay';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const STATUSBAR_HEIGHT = StatusBar.currentHeight || (Platform.OS === 'ios' ? 44 : 0);

// ─── Types ────────────────────────────────────────────────────────
interface Offer {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  code: string;
  color: string;
  gradient: string[];
  icon: string;
  expiry: string;
}

// ─── Mock Data ────────────────────────────────────────────────────
const OFFERS: Offer[] = [
  {
    id: '1',
    title: '20% OFF',
    subtitle: 'First Order Special',
    description: 'Get 20% off on your first order with IsuruEats. Experience the premium taste!',
    code: 'WELCOME20',
    color: '#FF7A3C',
    gradient: ['#FF9347', '#FF7A3C'],
    icon: 'gift-outline',
    expiry: 'Valid for new users only',
  },
  {
    id: '2',
    title: 'FREE DELIVERY',
    subtitle: 'Weekend Feast',
    description: 'Order more than LKR 2,500 and enjoy free delivery to your doorstep.',
    code: 'FREESHIP',
    color: '#4CAF50',
    gradient: ['#66BB6A', '#4CAF50'],
    icon: 'bicycle-outline',
    expiry: 'Expires in 2 days',
  },
  {
    id: '3',
    title: 'BUY 1 GET 1',
    subtitle: 'Pizza Friday',
    description: 'Buy any large pizza and get a medium pizza absolutely free!',
    code: 'PIZZA2',
    color: '#E91E63',
    gradient: ['#EC407A', '#E91E63'],
    icon: 'pizza-outline',
    expiry: 'Every Friday',
  },
  {
    id: '4',
    title: 'LKR 500 OFF',
    subtitle: 'Family Dinners',
    description: 'Save LKR 500 on orders above LKR 4,000 for full family meals.',
    code: 'FAMILY500',
    color: '#2196F3',
    gradient: ['#42A5F5', '#2196F3'],
    icon: 'restaurant-outline',
    expiry: 'Expires in 5 days',
  },
];

// ══════════════════════════════════════════════════════════════════
// OFFER CARD COMPONENT
// ══════════════════════════════════════════════════════════════════
const OfferCard = ({ offer, index, anim }: { offer: Offer; index: number; anim: Animated.Value }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    Clipboard.setString(offer.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [50 * (index + 1), 0],
  });

  return (
    <Animated.View style={[styles.cardWrapper, { opacity: anim, transform: [{ translateY }] }]}>
      <LinearGradient
        colors={offer.gradient as any}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.cardGradient}
      >
        {/* Background Decorative Circles */}
        <View style={styles.circle1} />
        <View style={styles.circle2} />

        <View style={styles.cardHeader}>
          <View style={styles.iconBox}>
            <Ionicons name={offer.icon as any} size={24} color="#FFFFFF" />
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>LIMITED TIME</Text>
          </View>
        </View>

        <View style={styles.cardContent}>
          <Text style={styles.offerTitle}>{offer.title}</Text>
          <Text style={styles.offerSubtitle}>{offer.subtitle}</Text>
          <Text style={styles.offerDescription}>{offer.description}</Text>
        </View>

        <View style={styles.cardFooter}>
          <View style={styles.codeContainer}>
            <Text style={styles.codeLabel}>PROMO CODE</Text>
            <View style={styles.codeRow}>
              <Text style={styles.codeText}>{offer.code}</Text>
              <TouchableOpacity onPress={handleCopy} activeOpacity={0.7} style={styles.copyBtn}>
                <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.expiryContainer}>
            <Ionicons name="time-outline" size={14} color="rgba(255,255,255,0.8)" />
            <Text style={styles.expiryText}>{offer.expiry}</Text>
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
  );
};


// ══════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════
export default function OffersScreen() {
  const router = useRouter();
  const {
    pendingOrderMeta,
    itemCount: cartCount,
    customerName,
    restaurantName: ctxRestaurantName,
    orderType: cartOrderType,
  } = useCart();
  const orderType = pendingOrderMeta?.orderType ?? cartOrderType ?? 'delivery';
  const titleName = customerDisplayName(customerName);
  const restLabel = ctxRestaurantName || 'Eats';
  const initial = titleName.charAt(0).toUpperCase();
  
  const getBadge = () => {
    switch (orderType as string) {
      case 'delivery': return { emoji: '🛵', label: 'Delivery', gradient: ['#FF9347', '#FF7A3C'] };
      case 'takeaway': return { emoji: '🥡', label: 'Takeaway', gradient: ['#667eea', '#764ba2'] };
      case 'dinein': return { emoji: '🍽️', label: 'Dine-In', gradient: ['#11998e', '#38ef7d'] };
      default: return { emoji: '🛵', label: 'Order', gradient: ['#FF9347', '#FF7A3C'] };
    }
  };
  const badge = getBadge();
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, []);

  return (
    <View style={styles.screen}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      {/* HEADER */}
      <LinearGradient
        colors={['#FF9347', '#FF7A3C', '#FF6B2B']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: STATUSBAR_HEIGHT + 10 }]}
      >
        {/* TOP ROW */}
        <View style={styles.topRow}>
          <View style={styles.headerLeft}>
            <LinearGradient
              colors={['rgba(255,255,255,0.35)', 'rgba(255,255,255,0.18)']}
              style={styles.profileAvatar}
            >
              <Text style={styles.profileInitial}>{initial}</Text>
            </LinearGradient>
            <View style={styles.profileNameArea}>
              <View style={styles.greetingRow}>
                <Text style={styles.greetingIcon}>🏷️</Text>
                <Text style={styles.greetingText}>Exclusive Deals</Text>
              </View>
              <Text style={styles.profileName} numberOfLines={1}>{titleName}</Text>
              <Text style={styles.headerRestaurantSub} numberOfLines={1}>{restLabel}</Text>
            </View>
          </View>
        </View>

        <View style={styles.headerTopRow}>
          <Text style={styles.headerTitle}>Offers</Text>
          <View style={styles.verticalDivider} />
          <Text style={styles.headerSubtitle}>
            {orderType === 'dinein' ? 'Delivery at table' : 'Exclusive'}
          </Text>
          <View style={{ flex: 1 }} />
          <LinearGradient
            colors={badge.gradient as any}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.orderTypePill}
          >
            <Text style={styles.orderTypePillEmoji}>{badge.emoji}</Text>
            <Text style={styles.orderTypePillLabel}>{badge.label}</Text>
          </LinearGradient>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* PROMO SEARCH */}
        <View style={styles.searchBox}>
          <Ionicons name="pricetag-outline" size={20} color="#94A3B8" />
          <TextInput
            placeholder="Enter promo code manually..."
            style={styles.searchInput}
            placeholderTextColor="#94A3B8"
          />
          <TouchableOpacity style={styles.applyBtn}>
            <Text style={styles.applyText}>Apply</Text>
          </TouchableOpacity>
        </View>

        {/* OFFERS LIST */}
        <View style={styles.offersList}>
          {OFFERS.map((offer, i) => (
            <OfferCard key={offer.id} offer={offer} index={i} anim={fadeAnim} />
          ))}
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <FooterNav />
    </View>
  );
}

// ─── STYLES ──────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },

  header: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  headerTopRow: { flexDirection: 'row', alignItems: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  profileAvatar: {
    width: 38, height: 38, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.4)',
  },
  profileInitial: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  profileNameArea: { flex: 1 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginBottom: 1 },
  greetingIcon: { fontSize: 10 },
  greetingText: { fontSize: 10, color: 'rgba(255,255,255,0.85)' },
  profileName: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  headerRestaurantSub: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.88)',
    marginTop: 2,
    maxWidth: SCREEN_WIDTH * 0.55,
  },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.3 },
  verticalDivider: { width: 1.5, height: 16, backgroundColor: 'rgba(255,255,255,0.3)', marginHorizontal: 10 },
  headerSubtitle: { fontSize: 13, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  orderTypePill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12,
  },
  orderTypePillEmoji: { fontSize: 13 },
  orderTypePillLabel: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },

  scroll: { flex: 1 },
  scrollContent: { padding: 24 },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 56,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 24,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 15,
    color: '#1E293B',
    fontWeight: '500',
  },
  applyBtn: {
    backgroundColor: '#1A2F4F',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  applyText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },

  offersList: { gap: 20 },

  cardWrapper: {
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
  cardGradient: { padding: 24, position: 'relative', overflow: 'hidden' },

  circle1: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  circle2: {
    position: 'absolute',
    bottom: -20,
    left: -20,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },

  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  badgeText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },

  cardContent: { marginBottom: 24 },
  offerTitle: { fontSize: 32, fontWeight: '900', color: '#FFFFFF', letterSpacing: -1 },
  offerSubtitle: {
    fontSize: 16,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.95)',
    marginTop: 2,
    marginBottom: 12,
  },
  offerDescription: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    lineHeight: 20,
    fontWeight: '500',
  },

  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
    paddingTop: 20,
  },
  codeContainer: { flex: 1 },
  codeLabel: { fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.7)', marginBottom: 4 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  codeText: { fontSize: 20, fontWeight: '900', color: '#FFFFFF', letterSpacing: 1 },
  copyBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  expiryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  expiryText: { fontSize: 11, fontWeight: '600', color: '#FFFFFF' },

});
