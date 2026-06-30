import React from 'react';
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
import SubHeader from '../components/SubHeader';
import FooterNav from '../components/FooterNav';
import { ENABLE_MULTI_RESTAURANT } from '../constants/appFeatures';

const AppColors = {
  primary: '#FF6B35',
  primaryLight: '#FF9A5C',
  background: '#F8F9FA',
  textDark: '#1C1C2E',
  textMedium: '#6B7280',
  textLight: '#9CA3AF',
  purple: '#8B5CF6',
  indigo: '#6366F1',
  amber: '#F59E0B',
};

export default function DiningScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <SubHeader title="Dining" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* BANNER */}
        <LinearGradient
          colors={[AppColors.purple, '#A78BFA']}
          style={styles.banner}
        >
          <View style={styles.bannerContent}>
            <Text style={styles.bannerTitle}>Dine-In Experience</Text>
            <Text style={styles.bannerSub}>{"Reserve your table\ntoday!"}</Text>
          </View>
          <View style={styles.bannerIconBox}>
            <Ionicons name="restaurant" size={32} color="#FFFFFF" />
          </View>
        </LinearGradient>

        {/* QUICK ACTIONS */}
        <Text style={styles.sectionHead}>Quick Actions</Text>
        <View style={styles.actionsRow}>
          <ActionCard
            label="Driver Mode"
            icon="car"
            color={AppColors.indigo}
            onPress={() => router.push('/driver')}
          />
          {ENABLE_MULTI_RESTAURANT ? (
            <ActionCard
              label="Change Restaurant"
              icon="storefront"
              color={AppColors.primary}
              onPress={() => router.push('/restaurant-select')}
            />
          ) : null}
        </View>

        {/* RESTAURANTS */}
        <Text style={styles.sectionHead}>Available Restaurants</Text>
        <DiningCard name="The Grand Restaurant" loc="Colombo 07" rating="4.8" tables="12 tables" />
        <DiningCard name="Ocean View Cafe" loc="Galle Face" rating="4.6" tables="5 tables" />
        <DiningCard name="Spice Garden" loc="Kandy" rating="4.7" tables="8 tables" />

      </ScrollView>

      <FooterNav />
    </View>
  );
}

const ActionCard = ({ label, icon, color, onPress }: any) => (
  <TouchableOpacity style={styles.actionCard} onPress={onPress}>
    <View style={[styles.actionIconBox, { backgroundColor: color + '1A' }]}>
      <Ionicons name={icon as any} size={24} color={color} />
    </View>
    <Text style={styles.actionLabel}>{label}</Text>
  </TouchableOpacity>
);

const DiningCard = ({ name, loc, rating, tables }: any) => (
  <View style={styles.diningCard}>
    <View style={styles.diningIconBox}>
      <Ionicons name="restaurant" size={26} color={AppColors.purple} />
    </View>
    <View style={styles.diningInfo}>
      <Text style={styles.diningName}>{name}</Text>
      <View style={styles.infoRow}>
        <Ionicons name="location" size={13} color={AppColors.textLight} />
        <Text style={styles.infoTxt}> {loc}</Text>
      </View>
      <View style={styles.infoRow}>
        <Ionicons name="star" size={14} color={AppColors.amber} />
        <Text style={styles.infoTxt}> {rating}  ·  {tables}</Text>
      </View>
    </View>
    <TouchableOpacity style={styles.bookBtn}>
      <Text style={styles.bookBtnTxt}>Book</Text>
    </TouchableOpacity>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  scroll: { flex: 1 },
  scrollContent: { padding: 18, paddingBottom: 110 },
  banner: {
    borderRadius: 20,
    padding: 22,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
  },
  bannerContent: { flex: 1 },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: 'bold',
  },
  bannerSub: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    marginTop: 6,
  },
  bannerIconBox: {
    width: 60,
    height: 60,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHead: {
    fontSize: 15,
    fontWeight: 'bold',
    color: AppColors.textDark,
    marginBottom: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 22,
  },
  actionCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  actionIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.textDark,
    textAlign: 'center',
  },
  diningCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  diningIconBox: {
    width: 52,
    height: 52,
    backgroundColor: AppColors.purple + '1A',
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diningInfo: {
    flex: 1,
    marginLeft: 12,
  },
  diningName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: AppColors.textDark,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  infoTxt: {
    fontSize: 12,
    color: AppColors.textLight,
  },
  bookBtn: {
    backgroundColor: AppColors.purple,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  bookBtnTxt: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
});
