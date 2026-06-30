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

const AppColors = {
  primary: '#FF6B35',
  background: '#F8F9FA',
  textDark: '#1C1C2E',
  textLight: '#9CA3AF',
  cyan: '#06B6D4',
  amber: '#F59E0B',
};

export default function TakeawayScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <SubHeader title="Takeaway" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* BANNER */}
        <LinearGradient
          colors={[AppColors.cyan, '#67E8F9']}
          style={styles.banner}
        >
          <View style={styles.bannerContent}>
            <Text style={styles.bannerTitle}>Takeaway</Text>
            <Text style={styles.bannerSub}>{"Order & pick up\nat the restaurant"}</Text>
          </View>
          <View style={styles.bannerIconBox}>
            <Ionicons name="bag-handle" size={32} color="#FFFFFF" />
          </View>
        </LinearGradient>

        {/* SEARCH BAR PLACEHOLDER */}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color={AppColors.textLight} />
          <Text style={styles.searchPlaceholder}>Search restaurants...</Text>
        </View>

        {/* RESTAURANTS */}
        <Text style={styles.sectionHead}>Nearby Restaurants</Text>
        <TakeawayCard name="Pizza Hut" loc="Colombo 03" rating="4.5" time="15-20 min" />
        <TakeawayCard name="KFC" loc="Colombo 04" rating="4.3" time="10-15 min" />
        <TakeawayCard name="Burger King" loc="Colombo 07" rating="4.4" time="20-25 min" />
        <TakeawayCard name="Subway" loc="Bambalapitiya" rating="4.2" time="10 min" />

      </ScrollView>

      <FooterNav />
    </View>
  );
}

const TakeawayCard = ({ name, loc, rating, time }: any) => (
  <View style={styles.takeawayCard}>
    <View style={styles.iconBox}>
      <Ionicons name="storefront" size={26} color={AppColors.cyan} />
    </View>
    <View style={styles.info}>
      <Text style={styles.nameTxt}>{name}</Text>
      <View style={styles.infoRow}>
        <Ionicons name="location" size={13} color={AppColors.textLight} />
        <Text style={styles.infoTxt}> {loc}</Text>
      </View>
      <View style={styles.infoRow}>
        <Ionicons name="star" size={14} color={AppColors.amber} />
        <Text style={styles.infoTxt}> {rating}</Text>
        <Ionicons name="time-outline" size={13} color={AppColors.textLight} style={{ marginLeft: 8 }} />
        <Text style={styles.infoTxt}> {time}</Text>
      </View>
    </View>
    <TouchableOpacity style={styles.orderBtn} onPress={() => {}}>
      <Text style={styles.orderBtnTxt}>Order</Text>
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
    marginBottom: 18,
  },
  bannerContent: { flex: 1 },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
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
  searchBar: {
    height: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  searchPlaceholder: {
    color: AppColors.textLight,
    fontSize: 14,
    marginLeft: 10,
  },
  sectionHead: {
    fontSize: 15,
    fontWeight: 'bold',
    color: AppColors.textDark,
    marginBottom: 12,
  },
  takeawayCard: {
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
  iconBox: {
    width: 52,
    height: 52,
    backgroundColor: AppColors.cyan + '1A',
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    marginLeft: 12,
  },
  nameTxt: {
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
  orderBtn: {
    backgroundColor: AppColors.cyan,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  orderBtnTxt: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
});
