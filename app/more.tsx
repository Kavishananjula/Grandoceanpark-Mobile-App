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
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const STATUSBAR_HEIGHT =
  StatusBar.currentHeight || (Platform.OS === 'ios' ? 44 : 0);

// ─── Constants ────────────────────────────────────────────────────
const AppColors = {
  primary: '#FF6B35',
  primaryDark: '#E55A26',
  primaryLight: '#FF9A5C',
  background: '#F8F9FA',
  cardBg: '#FFFFFF',
  textDark: '#1C1C2E',
  textMedium: '#6B7280',
  textLight: '#9CA3AF',
  divider: '#F0F0F0',
  green: '#22C55E',
  blue: '#3B82F6',
  purple: '#8B5CF6',
  pink: '#EC4899',
  cyan: '#06B6D4',
  amber: '#F59E0B',
  red: '#EF4444',
  indigo: '#6366F1',
};

// ─── Helpers ──────────────────────────────────────────────────────
const getGreetingText = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Good Morning 👋';
  if (h >= 12 && h < 17) return 'Good Afternoon 👋';
  if (h >= 17 && h < 21) return 'Good Evening 👋';
  return 'Good Night 👋';
};

// ══════════════════════════════════════════════════════════════════
// COMPONENTS
// ══════════════════════════════════════════════════════════════════

// ── HEADER ──────────────────────────────────────────────────────
const MoreHeader = ({
  name,
  onEditPress,
}: {
  name: string;
  onEditPress: () => void;
}) => {
  const initial = name ? name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'U';
  return (
    <LinearGradient
      colors={[AppColors.primary, AppColors.primaryLight]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.header}
    >
      <View style={{ height: STATUSBAR_HEIGHT }} />
      <View style={styles.headerContent}>
        {/* Top Bar */}
        <View style={styles.headerTopBar}>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>{getGreetingText()}</Text>
          </View>
          <TouchableOpacity
            style={styles.editBtn}
            onPress={onEditPress}
            activeOpacity={0.7}
          >
            <Ionicons name="create-outline" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Profile Row */}
        <View style={styles.profileRow}>
          <View style={styles.avatarBox}>
            <Text style={styles.avatarInitial}>{initial}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{name || 'Guest User'}</Text>
            <View style={styles.memberSinceRow}>
              <Ionicons name="calendar-outline" size={12} color="rgba(255,255,255,0.7)" />
              <Text style={styles.memberSinceText}> Member since 2024</Text>
            </View>
          </View>
        </View>
      </View>
    </LinearGradient>
  );
};

// ── QUICK ACTION ────────────────────────────────────────────────
const QuickAction = ({
  icon,
  label,
  color,
  onPress,
}: {
  icon: string;
  label: string;
  color: string;
  onPress: () => void;
}) => (
  <TouchableOpacity
    style={styles.quickAction}
    onPress={onPress}
    activeOpacity={0.7}
  >
    <View style={[styles.quickActionIconBox, { backgroundColor: color + '1F' }]}>
      <Ionicons name={icon as any} size={22} color={color} />
    </View>
    <Text style={styles.quickActionLabel}>{label}</Text>
  </TouchableOpacity>
);

// ── SECTION HEADER ──────────────────────────────────────────────
const SectionHeader = ({ label }: { label: string }) => (
  <View style={styles.sectionHeader}>
    <View style={styles.sectionIndicator} />
    <Text style={styles.sectionLabel}>{label}</Text>
  </View>
);

// ── MENU ITEM ───────────────────────────────────────────────────
const MenuItem = ({
  icon,
  label,
  sub,
  color,
  onPress,
  isLast = false,
}: {
  icon: string;
  label: string;
  sub: string;
  color: string;
  onPress: () => void;
  isLast?: boolean;
}) => (
  <View>
    <TouchableOpacity
      style={styles.menuItem}
      onPress={onPress}
      activeOpacity={0.6}
    >
      <View style={[styles.menuItemIconBox, { backgroundColor: color + '1A' }]}>
        <Ionicons name={icon as any} size={22} color={color} />
      </View>
      <View style={styles.menuItemContent}>
        <Text style={styles.menuItemLabel}>{label}</Text>
        <Text style={styles.menuItemSub}>{sub}</Text>
      </View>
      <View style={styles.menuItemArrow}>
        <Ionicons name="chevron-forward" size={13} color={AppColors.textMedium} />
      </View>
    </TouchableOpacity>
    {!isLast && <View style={styles.menuDivider} />}
  </View>
);

import FooterNav from '../components/FooterNav';
import { ENABLE_MULTI_RESTAURANT } from '../constants/appFeatures';

// ══════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════
import { useCart } from '../context/CartContext';

export default function MoreScreen() {
  const router = useRouter();
  const { customerName, logout } = useCart();

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: () => {
          logout();
          router.replace('/');
      }},
    ]);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      
    <MoreHeader name={customerName} onEditPress={() => router.push('/profile' as any)} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Quick Actions Row */}
        <View style={styles.quickActionsRow}>
          <QuickAction
            icon="receipt-outline"
            label="Orders"
            color={AppColors.amber}
            onPress={() => router.push('/orders' as any)}
          />
          <QuickAction
            icon="heart-outline"
            label="Favourites"
            color={AppColors.pink}
            onPress={() => router.push('/favorites' as any)}
          />
          <QuickAction
            icon="location-outline"
            label="Track"
            color={AppColors.green}
            onPress={() => router.push('/track' as any)}
          />
          <QuickAction
            icon="time-outline"
            label="History"
            color={AppColors.indigo}
            onPress={() => router.push('/orders' as any)}
          />
        </View>

        {/* Account Section */}
        <SectionHeader label="Account" />
        <View style={styles.menuGroup}>
          <MenuItem
            icon="person-outline"
            label="Profile"
            sub="View & edit your info"
            color={AppColors.blue}
            onPress={() => router.push('/profile' as any)}
          />
          <MenuItem
            icon="heart-outline"
            label="Favourites"
            sub="Your saved items"
            color={AppColors.pink}
            onPress={() => router.push('/favorites' as any)}
          />
          <MenuItem
            icon="receipt-outline"
            label="Orders"
            sub="View active orders"
            color={AppColors.amber}
            onPress={() => router.push('/orders' as any)}
          />
          <MenuItem
            icon="location-outline"
            label="Track"
            sub="Real-time tracking"
            color={AppColors.green}
            onPress={() => router.push('/track' as any)}
            isLast
          />
        </View>

        {/* Services Section */}
        <SectionHeader label="Services" />
        <View style={styles.menuGroup}>
          <MenuItem
            icon="restaurant-outline"
            label="Dining"
            sub="Reserve a table"
            color={AppColors.purple}
            onPress={() => router.push('/dining' as any)}
          />
          <MenuItem
            icon="bag-handle-outline"
            label="Takeaway"
            sub="Pick up your order"
            color={AppColors.cyan}
            onPress={() => router.push('/takeaway' as any)}
            isLast
          />
        </View>

        {/* My Account Section */}
        <SectionHeader label="My Account" />
        <View style={styles.menuGroup}>
          <MenuItem
            icon="person-outline"
            label="My Profile"
            sub="Personal information"
            color={AppColors.indigo}
            onPress={() => router.push('/profile' as any)}
          />
          <MenuItem
            icon="bookmark-outline"
            label="Favourites"
            sub="Saved restaurants & food"
            color={AppColors.pink}
            onPress={() => router.push('/favorites' as any)}
          />
          <MenuItem
            icon="time-outline"
            label="Order History"
            sub="All past orders"
            color={AppColors.amber}
            onPress={() => router.push('/orders' as any)}
            isLast
          />
        </View>

        {/* Dining Options Section */}
        <SectionHeader label="Dining Options" />
        <View style={styles.menuGroup}>
          <MenuItem
            icon="car-outline"
            label="Driver Mode"
            sub="Switch to delivery driver"
            color={AppColors.indigo}
            onPress={() => router.push('/driver' as any)}
          />
          {ENABLE_MULTI_RESTAURANT ? (
            <MenuItem
              icon="storefront-outline"
              label="Change Restaurant"
              sub="Switch branch location"
              color={AppColors.primary}
              onPress={() => router.push('/restaurant-select' as any)}
              isLast
            />
          ) : null}
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={handleLogout}
          activeOpacity={0.7}
        >
          <View style={styles.logoutIconBox}>
            <Ionicons name="log-out-outline" size={18} color={AppColors.red} />
          </View>
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* FOOTER NAV */}
      <FooterNav />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  header: {
    paddingTop: STATUSBAR_HEIGHT,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  headerContent: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 22,
  },
  headerTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: AppColors.green,
    marginRight: 6,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '500',
  },
  editBtn: {
    width: 38,
    height: 38,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarBox: {
    width: 64,
    height: 64,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: 'bold',
  },
  profileInfo: {
    marginLeft: 14,
    flex: 1,
  },
  profileName: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  memberSinceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  memberSinceText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
  },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 110 },
  
  // Quick Actions
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 22,
  },
  quickAction: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  quickActionIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },
  quickActionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: AppColors.textDark,
  },

  // Section Header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 22,
  },
  sectionIndicator: {
    width: 4,
    height: 16,
    backgroundColor: AppColors.primary,
    borderRadius: 4,
    marginRight: 8,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: AppColors.textDark,
    letterSpacing: 0.3,
  },

  // Menu Group
  menuGroup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  menuItemIconBox: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemContent: {
    flex: 1,
    marginLeft: 14,
  },
  menuItemLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.textDark,
  },
  menuItemSub: {
    fontSize: 11,
    color: AppColors.textLight,
    marginTop: 2,
    fontWeight: '400',
  },
  menuItemArrow: {
    width: 28,
    height: 28,
    backgroundColor: AppColors.background,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuDivider: {
    height: 1,
    backgroundColor: AppColors.divider,
    marginLeft: 74,
  },

  // Logout
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 16,
    marginTop: 26,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  logoutIconBox: {
    width: 36,
    height: 36,
    backgroundColor: AppColors.red + '1A',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  logoutText: {
    color: AppColors.red,
    fontSize: 15,
    fontWeight: '600',
  },
});
