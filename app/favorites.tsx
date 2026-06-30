import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import SubHeader from '../components/SubHeader';
import FooterNav from '../components/FooterNav';

const AppColors = {
  primary: '#FF6B35',
  cardBg: '#FFFFFF',
  textDark: '#1C1C2E',
  textLight: '#9CA3AF',
  amber: '#F59E0B',
  pink: '#EC4899',
  background: '#F8F9FA',
};

const FAV_ITEMS = [
  { name: 'Margherita Pizza', rest: 'Pizza Hut', price: 'LKR 1,200', rating: '4.8' },
  { name: 'Chicken Burger', rest: 'KFC', price: 'LKR 950', rating: '4.6' },
  { name: 'Pad Thai', rest: 'Thai Cuisine', price: 'LKR 1,100', rating: '4.7' },
  { name: 'Caesar Salad', rest: 'Green Bowl', price: 'LKR 750', rating: '4.5' },
  { name: 'Chocolate Lava Cake', rest: 'Sweet Treats', price: 'LKR 650', rating: '4.9' },
];

export default function FavoritesScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <SubHeader title="Favourites" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {FAV_ITEMS.map((item, idx) => (
          <View key={idx} style={styles.favCard}>
            <View style={styles.imgBox}>
              <Ionicons name="fast-food" size={28} color={AppColors.primary} />
            </View>
            
            <View style={styles.content}>
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.restName}>{item.rest}</Text>
              
              <View style={styles.priceRow}>
                <Text style={styles.priceTxt}>{item.price}</Text>
                <View style={styles.ratingRow}>
                  <Ionicons name="star" size={15} color={AppColors.amber} />
                  <Text style={styles.ratingTxt}>{item.rating}</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity style={styles.favBtn}>
              <Ionicons name="heart" size={18} color={AppColors.pink} />
            </TouchableOpacity>
          </View>
        ))}

        <View style={{ height: 40 }} />
      </ScrollView>

      <FooterNav />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  scroll: { flex: 1 },
  scrollContent: { padding: 18, paddingBottom: 110 },
  favCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  imgBox: {
    width: 62,
    height: 62,
    backgroundColor: AppColors.primary + '1A',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    marginLeft: 14,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.textDark,
  },
  restName: {
    fontSize: 12,
    color: AppColors.textLight,
    marginTop: 3,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  priceTxt: {
    fontSize: 14,
    fontWeight: '700',
    color: AppColors.primary,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingTxt: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 2,
    color: AppColors.textDark,
  },
  favBtn: {
    width: 36,
    height: 36,
    backgroundColor: AppColors.pink + '1A',
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
});
