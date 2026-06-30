import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import SubHeader from '../../components/SubHeader';
import FooterNav from '../../components/FooterNav';

const AppColors = {
  primary: '#FF6B35',
  background: '#F8F9FA',
  textDark: '#1C1C2E',
  textLight: '#9CA3AF',
  green: '#22C55E',
  blue: '#3B82F6',
  amber: '#F59E0B',
  purple: '#8B5CF6',
  divider: '#F0F0F0',
};

export default function DriverModeScreen() {
  const [isOnline, setIsOnline] = useState(false);

  return (
    <View style={styles.container}>
      <SubHeader title="Driver Mode" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={isOnline ? ['#22C55E', '#4ADE80'] : ['#9CA3AF', '#D1D5DB']}
          style={styles.statusBanner}
        >
          <View style={styles.iconCircle}>
            <Ionicons
              name={isOnline ? 'car' : 'car-outline'}
              size={34}
              color="#FFFFFF"
            />
          </View>
          <Text style={styles.statusTitle}>
            {isOnline ? 'You are Online' : 'You are Offline'}
          </Text>
          <Text style={styles.statusSub}>
            {isOnline ? 'Ready to accept orders' : 'Go online to receive orders'}
          </Text>

          <TouchableOpacity
            style={styles.toggleBtn}
            onPress={() => setIsOnline(!isOnline)}
            activeOpacity={0.8}
          >
            <Text style={[styles.toggleBtnTxt, { color: isOnline ? '#EF4444' : '#22C55E' }]}>
              {isOnline ? 'Go Offline' : 'Go Online'}
            </Text>
          </TouchableOpacity>
        </LinearGradient>

        <View style={styles.statsRow}>
          <StatCard label="Today's Earnings" val="LKR 3,500" icon="payments" color={AppColors.green} />
          <StatCard label="Deliveries" val="8" icon="bicycle" color={AppColors.blue} />
        </View>

        <View style={styles.statsRow}>
          <StatCard label="Rating" val="4.8 ⭐" icon="star" color={AppColors.amber} />
          <StatCard label="Hours Online" val="6h 30m" icon="time" color={AppColors.purple} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recent Deliveries</Text>
          <DeliveryRow route="Pizza Hut → Colombo 03" time="12:30 PM" earn="LKR 350" />
          <View style={styles.divider} />
          <DeliveryRow route="KFC → Bambalapitiya" time="11:45 AM" earn="LKR 280" />
          <View style={styles.divider} />
          <DeliveryRow route="Burger King → Dehiwala" time="10:20 AM" earn="LKR 450" />
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      <FooterNav />
    </View>
  );
}

const StatCard = ({ label, val, icon, color }: any) => (
  <View style={styles.statCard}>
    <View style={[styles.statIconBox, { backgroundColor: color + '1A' }]}>
      <Ionicons name={icon as any} size={22} color={color} />
    </View>
    <Text style={styles.statVal}>{val}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const DeliveryRow = ({ route, time, earn }: any) => (
  <View style={styles.deliveryRow}>
    <View style={styles.routeIconBox}>
      <Ionicons name="map-outline" size={18} color={AppColors.primary} />
    </View>
    <View style={styles.routeInfo}>
      <Text style={styles.routeTxt}>{route}</Text>
      <Text style={styles.timeTxt}>{time}</Text>
    </View>
    <Text style={styles.earnTxt}>{earn}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  scroll: { flex: 1 },
  scrollContent: { padding: 18, paddingBottom: 110 },
  statusBanner: {
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
    marginBottom: 18,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 4,
  },
  iconCircle: {
    width: 64,
    height: 64,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  statusTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  statusSub: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    marginTop: 5,
  },
  toggleBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 36,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 20,
  },
  toggleBtnTxt: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  statIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statVal: {
    fontSize: 17,
    fontWeight: 'bold',
    color: AppColors.textDark,
  },
  statLabel: {
    fontSize: 11,
    color: AppColors.textLight,
    marginTop: 2,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    marginTop: 6,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: AppColors.textDark,
    marginBottom: 14,
  },
  deliveryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  routeIconBox: {
    width: 36,
    height: 36,
    backgroundColor: AppColors.primary + '1A',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeInfo: {
    flex: 1,
    marginLeft: 10,
  },
  routeTxt: {
    fontSize: 13,
    fontWeight: '500',
    color: AppColors.textDark,
  },
  timeTxt: {
    fontSize: 11,
    color: AppColors.textLight,
  },
  earnTxt: {
    color: AppColors.green,
    fontWeight: 'bold',
    fontSize: 14,
  },
  divider: {
    height: 1,
    backgroundColor: AppColors.divider,
    marginVertical: 8,
    marginLeft: 46,
  },
});
