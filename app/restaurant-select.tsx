import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import SubHeader from '../components/SubHeader';
import FooterNav from '../components/FooterNav';
import { useCart } from '../context/CartContext';
import { ENABLE_MULTI_RESTAURANT, SINGLE_RESTAURANT } from '../constants/appFeatures';

const AppColors = {
  primary: '#FF6B35',
  primaryLight: '#FF9A5C',
  background: '#F8F9FA',
  textDark: '#1C1C2E',
  textMedium: '#6B7280',
  textLight: '#9CA3AF',
  amber: '#F59E0B',
};

type ApiRestaurant = {
  id: string;
  name: string;
  address?: string | null;
  city?: string | null;
  rating?: number | string | null;
};

export default function RestaurantSelectScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { restaurantId, setRestaurantId, API_HOST } = useCart();

  const [list, setList] = useState<ApiRestaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (ENABLE_MULTI_RESTAURANT) return;
    router.replace('/home');
  }, [router, setRestaurantId]);

  const load = useCallback(async () => {
    if (!ENABLE_MULTI_RESTAURANT) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_HOST}/api/restaurants?t=${Date.now()}`);
      const data = await res.json().catch(() => ({}));
      const rows: ApiRestaurant[] = Array.isArray(data?.restaurants)
        ? data.restaurants
        : [];
      setList(rows);
      setSelectedId((prev) => {
        if (restaurantId && rows.some((r) => r.id === restaurantId)) {
          return restaurantId;
        }
        if (prev && rows.some((r) => r.id === prev)) {
          return prev;
        }
        return rows[0]?.id ?? null;
      });
    } catch {
      setError('Could not load restaurants. Check API and try again.');
      setList([]);
    } finally {
      setLoading(false);
    }
  }, [API_HOST, restaurantId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!ENABLE_MULTI_RESTAURANT) return null;

  const onConfirm = () => {
    const item = list.find((r) => r.id === selectedId);
    if (item) {
      setRestaurantId(item.id, item.name);
    }
    router.back();
  };

  return (
    <View style={styles.container}>
      <SubHeader title="Change Restaurant" />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={AppColors.primary} />
          <Text style={styles.hint}>Loading restaurants…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={load} style={styles.retryBtn}>
            <Text style={styles.retryTxt}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 140 + Math.max(insets.bottom, 8) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {list.map((item) => {
            const isSelected = item.id === selectedId;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.branchCard, isSelected && styles.selectedCard]}
                onPress={() => setSelectedId(item.id)}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.iconBox,
                    {
                      backgroundColor:
                        (isSelected ? AppColors.primary : AppColors.textLight) +
                        '1A',
                    },
                  ]}
                >
                  <Ionicons
                    name="storefront"
                    size={24}
                    color={isSelected ? AppColors.primary : AppColors.textMedium}
                  />
                </View>

                <View style={styles.content}>
                  <Text
                    style={[
                      styles.branchName,
                      { color: isSelected ? AppColors.primary : AppColors.textDark },
                    ]}
                  >
                    {item.name}
                  </Text>
                  {(item.address || item.city) && (
                    <Text style={styles.addressTxt} numberOfLines={2}>
                      {[item.address, item.city].filter(Boolean).join(' · ')}
                    </Text>
                  )}
                  {item.rating != null && item.rating !== '' && (
                    <View style={styles.ratingRow}>
                      <Ionicons name="star" size={14} color={AppColors.amber} />
                      <Text style={styles.ratingTxt}>
                        {' '}
                        {String(item.rating)}
                      </Text>
                    </View>
                  )}
                </View>

                <View
                  style={[
                    styles.radioBox,
                    {
                      backgroundColor: isSelected
                        ? AppColors.primary
                        : AppColors.background,
                    },
                  ]}
                >
                  {isSelected && (
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  )}
                </View>
              </TouchableOpacity>
            );
          })}

          <View style={{ height: 20 }} />
        </ScrollView>
      )}

      {!loading && !error && list.length > 0 && (
        <View style={[styles.bottomBar, { bottom: 72 + Math.max(insets.bottom, 8) }]}>
          <TouchableOpacity
            style={styles.confirmBtn}
            onPress={onConfirm}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={[AppColors.primary, AppColors.primaryLight]}
              style={styles.confirmGradient}
            >
              <Text style={styles.confirmTxt}>Confirm selection</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}

      <FooterNav />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  hint: { marginTop: 12, color: AppColors.textLight, fontSize: 14 },
  errorText: { color: '#B91C1C', textAlign: 'center', marginBottom: 12 },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: AppColors.primary,
    borderRadius: 12,
  },
  retryTxt: { color: '#fff', fontWeight: '700' },
  scroll: { flex: 1 },
  scrollContent: { padding: 18 },
  branchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  selectedCard: {
    borderColor: AppColors.primary,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    marginLeft: 12,
  },
  branchName: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  addressTxt: {
    fontSize: 12,
    color: AppColors.textLight,
    marginTop: 3,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  ratingTxt: {
    fontSize: 12,
  },
  radioBox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 18,
    paddingBottom: 8,
  },
  confirmBtn: {
    height: 52,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: AppColors.primary,
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 4,
  },
  confirmGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTxt: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
