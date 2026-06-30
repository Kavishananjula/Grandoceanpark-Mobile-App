// screens/RestaurantSelectScreen.tsx

import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Dimensions,
  Animated,
  Platform,
  ActivityIndicator,
  Image,
  StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCart } from '../context/CartContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const COLUMN_WIDTH = (SCREEN_WIDTH - 48) / 2;

// ─── Types ────────────────────────────────────────────────────────
interface Restaurant {
  id: string;
  name: string;
  logo?: string;
  emoji?: string;
  cuisineType?: string;
  category?: string;
  city?: string;
  rating?: number;
  distance?: string;
  isOpen?: boolean;
  deliveryFee?: number | string;
  prepTimeMins?: number;
  totalOrders?: number;
}

interface RestaurantSelectScreenProps {
  onSelect: (id: string, name: string) => void;
}

// ─── Floating Circle ──────────────────────────────────────────────
const FloatingCircle = ({
  size,
  style,
  delay,
}: {
  size: number;
  style: any;
  delay: number;
}) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1,
          duration: 4000,
          delay,
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: 4000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -20],
  });

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: 'rgba(255,255,255,1)',
          transform: [{ translateY }],
        },
        style,
      ]}
    />
  );
};

// ─── Skeleton Card ────────────────────────────────────────────────
const SkeletonCard = ({ index }: { index: number }) => {
  const shimmer = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 0.9,
          duration: 800,
          delay: index * 100,
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0.4,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <Animated.View style={[styles.card, { opacity: shimmer }]}>
      <View style={styles.skeletonEmoji} />
      <View style={styles.skeletonTitle} />
      <View style={styles.skeletonSub} />
      <View style={styles.skeletonBottom} />
    </Animated.View>
  );
};

// ─── Restaurant Card ──────────────────────────────────────────────
const RestaurantCard = ({
  restaurant,
  onSelect,
  index,
  contentAnim,
  API_HOST,
}: {
  restaurant: Restaurant;
  onSelect: (id: string, name: string) => void;
  index: number;
  contentAnim: Animated.Value;
  API_HOST: string;
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: 1,
      friction: 8,
      tension: 60,
      delay: index * 80,
      useNativeDriver: true,
    }).start();
  }, []);

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [40, 0],
  });

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.95,
      friction: 8,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 6,
      useNativeDriver: true,
    }).start();
  };

  const getEmojiColors = (name: string): string[] => {
    const safeName = name || 'R';
    const colors = [
      ['#FFF5F0', '#FFE8D9'],
      ['#F0F5FF', '#D9E8FF'],
      ['#F0FFF4', '#D9FFE8'],
      ['#FFF9F0', '#FFE8C2'],
      ['#FFF0F5', '#FFD9EB'],
      ['#F5F0FF', '#E8D9FF'],
    ];
    const index = safeName.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const bgColors = getEmojiColors(restaurant.name);
  const isOpen = restaurant.isOpen !== false;
  const logoRaw = (restaurant.logo || '').trim();
  const logoUri = /^https?:\/\//i.test(logoRaw)
    ? logoRaw
    : logoRaw
      ? `${API_HOST.replace(/\/$/, '')}${logoRaw.startsWith('/') ? '' : '/'}${logoRaw}`
      : '';

  return (
    <Animated.View
      style={[
        {
          width: COLUMN_WIDTH,
          opacity: slideAnim,
          transform: [{ translateY }, { scale: scaleAnim }],
        },
        { marginBottom: 16 },
      ]}
    >
      <TouchableOpacity
        onPress={() => onSelect(restaurant.id, restaurant.name)}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={1}
        style={[styles.card, !isOpen && styles.cardClosed]}
      >
        {/* Image / Emoji area */}
        <LinearGradient
          colors={bgColors as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.emojiBox}
        >
          <View style={styles.emojiBoxCircle} />

          {logoUri ? (
            <Image
              source={{ uri: logoUri }}
              style={styles.logoImage}
              resizeMode="cover"
            />
          ) : (
            <Text style={styles.resEmoji}>
              {restaurant.emoji || '🍴'}
            </Text>
          )}

          <View
            style={[
              styles.openBadge,
              { backgroundColor: isOpen ? '#4CAF50' : '#9E9E9E' },
            ]}
          >
            <View style={styles.openDot} />
            <Text style={styles.openBadgeText}>
              {isOpen ? 'Open' : 'Closed'}
            </Text>
          </View>
        </LinearGradient>

        <View style={styles.cardContent}>
          <Text style={styles.resName} numberOfLines={1}>
            {restaurant.name}
          </Text>
          <Text style={styles.resCategory} numberOfLines={1}>
            {restaurant.city || restaurant.cuisineType || restaurant.category || 'Restaurant'}
          </Text>

          <View style={styles.resInfo}>
            <View style={styles.ratingBox}>
              <Ionicons name="star" size={11} color="#F59E0B" />
              <Text style={styles.ratingTxt}>
                {Number(restaurant.rating || 4.5).toFixed(1)}
              </Text>
            </View>

            <View style={styles.infoDot} />

            <Text style={styles.distTxt}>
              {restaurant.distance || '1.0km'}
            </Text>
          </View>

          <View style={styles.bottomRow}>
            {restaurant.deliveryFee !== undefined ? (
              <View style={styles.feeChip}>
                <Ionicons name="bicycle-outline" size={11} color="#FF7A3C" />
                <Text style={styles.feeText}>
                  {Number(restaurant.deliveryFee) === 0
                    ? 'Free'
                    : `LKR ${Number(restaurant.deliveryFee)}`}
                </Text>
              </View>
            ) : null}

            {restaurant.prepTimeMins ? (
              <View style={styles.timeChip}>
                <Ionicons name="time-outline" size={11} color="#9E9E9E" />
                <Text style={styles.timeText}>
                  {restaurant.prepTimeMins} min
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.cardArrow}>
          <Ionicons name="chevron-forward" size={14} color="#BDBDBD" />
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function RestaurantSelectScreen({
  onSelect,
}: RestaurantSelectScreenProps) {
  const insets = useSafeAreaInsets();
  const { API_HOST } = useCart();

  const [search, setSearch] = useState('');
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');

  const headerAnim = useRef(new Animated.Value(0)).current;
  const contentAnim = useRef(new Animated.Value(0)).current;
  const searchScaleAnim = useRef(new Animated.Value(1)).current;

  const FILTERS = [
    { key: 'all', label: 'All', icon: 'grid-outline' },
    { key: 'open', label: 'Open Now', icon: 'time-outline' },
    { key: 'popular', label: 'Popular', icon: 'flame-outline' },
    { key: 'nearby', label: 'Nearby', icon: 'location-outline' },
  ];

  useEffect(() => {
    Animated.stagger(150, [
      Animated.spring(headerAnim, {
        toValue: 1,
        friction: 8,
        tension: 50,
        useNativeDriver: true,
      }),
      Animated.timing(contentAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();

    fetchRestaurants();
  }, []);

  const fetchRestaurants = async () => {
    try {
      const res = await fetch(`${API_HOST}/api/restaurants`);
      const data = await res.json();
      if (data.ok || data.restaurants) {
        setRestaurants(data.restaurants || []);
      }
    } catch (e) {
      console.log('Error fetching restaurants', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchRestaurants();
  };

  const handleSearchFocus = () => {
    setSearchFocused(true);
    Animated.spring(searchScaleAnim, {
      toValue: 1.02,
      friction: 8,
      useNativeDriver: true,
    }).start();
  };

  const handleSearchBlur = () => {
    setSearchFocused(false);
    Animated.spring(searchScaleAnim, {
      toValue: 1,
      friction: 8,
      useNativeDriver: true,
    }).start();
  };

  const filtered = restaurants.filter((r) => {
    const matchSearch = r.name.toLowerCase().includes(search.toLowerCase());
    const matchFilter =
      activeFilter === 'all' ||
      (activeFilter === 'open' && r.isOpen) ||
      (activeFilter === 'popular' && (Number(r.rating) || 0) >= 4.5) ||
      (activeFilter === 'nearby' && parseFloat(r.distance || '99') <= 2.5);
    return matchSearch && matchFilter;
  });

  const headerTranslateY = headerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-80, 0],
  });

  return (
    <View style={styles.container}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      <Animated.View
        style={[
          styles.headerWrapper,
          {
            opacity: headerAnim,
            transform: [{ translateY: headerTranslateY }],
          },
        ]}
      >
        <LinearGradient
          colors={['#FF9347', '#FF7A3C', '#FF6B2B']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.header, { paddingTop: insets.top + 16 }]}
        >
          <FloatingCircle size={180} style={{ top: -60, right: -50, opacity: 0.1 }} delay={0} />
          <FloatingCircle size={100} style={{ top: 30, left: -30, opacity: 0.08 }} delay={1200} />
          <FloatingCircle size={60} style={{ bottom: 20, right: 80, opacity: 0.12 }} delay={600} />
          <FloatingCircle size={40} style={{ top: 20, right: 140, opacity: 0.07 }} delay={1800} />

          <View style={styles.headerTopRow}>
            <View style={styles.headerIconBox}>
              <Text style={styles.headerIconEmoji}>🍽️</Text>
            </View>
            <View style={styles.headerTextArea}>
              <Text style={styles.headerTag}>Eats</Text>
              <Text style={styles.headerTitle}>Choose Restaurant</Text>
            </View>
            <View style={styles.headerBadge}>
              <Text style={styles.headerBadgeText}>{restaurants.length}+</Text>
              <Text style={styles.headerBadgeSub}>Places</Text>
            </View>
          </View>

          <Text style={styles.headerSub}>Where would you like to order today? 🛵</Text>

          <View style={styles.statsRow}>
            {[
              { icon: '🏪', value: `${restaurants.length}`, label: 'Restaurants' },
              { icon: '✅', value: `${restaurants.filter((r) => r.isOpen !== false).length}`, label: 'Open Now' },
              { icon: '⚡', value: '15-45', label: 'Mins Delivery' },
            ].map((stat, i) => (
              <React.Fragment key={i}>
                <View style={styles.statItem}>
                  <Text style={styles.statEmoji}>{stat.icon}</Text>
                  <Text style={styles.statValue}>{stat.value}</Text>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                </View>
                {i < 2 && <View style={styles.statDivider} />}
              </React.Fragment>
            ))}
          </View>

          <Animated.View style={[styles.searchBarWrapper, { transform: [{ scale: searchScaleAnim }] }]}>
            <View style={[styles.searchBar, searchFocused && styles.searchBarFocused]}>
              <Ionicons name="search-outline" size={20} color={searchFocused ? '#FF7A3C' : '#9CA3AF'} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search restaurants..."
                placeholderTextColor="#BDBDBD"
                value={search}
                onChangeText={setSearch}
                onFocus={handleSearchFocus}
                onBlur={handleSearchBlur}
                returnKeyType="search"
              />
              {search.length > 0 ? (
                <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close-circle" size={18} color="#BDBDBD" />
                </TouchableOpacity>
              ) : (
                <View style={styles.searchMicBtn}>
                  <Ionicons name="mic-outline" size={16} color="#FF7A3C" />
                </View>
              )}
            </View>
          </Animated.View>
          <View style={{ height: 8 }} />
        </LinearGradient>
        <View style={styles.headerCurve} />
      </Animated.View>

      <Animated.View style={[styles.scrollWrapper, { opacity: contentAnim }]}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={true}
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow} bounces={false}>
            {FILTERS.map((filter) => {
              const isActive = activeFilter === filter.key;
              return (
                <TouchableOpacity key={filter.key} onPress={() => setActiveFilter(filter.key)} activeOpacity={0.8} style={[styles.filterChip, isActive && styles.filterChipActive]}>
                  {isActive ? (
                    <LinearGradient colors={['#FF9347', '#FF7A3C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.filterChipGrad}>
                      <Ionicons name={filter.icon as any} size={13} color="#FFFFFF" />
                      <Text style={styles.filterChipTextActive}>{filter.label}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={styles.filterChipInner}>
                      <Ionicons name={filter.icon as any} size={13} color="#9E9E9E" />
                      <Text style={styles.filterChipText}>{filter.label}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {!loading && (
            <View style={styles.resultsRow}>
              <Text style={styles.resultsText}>{filtered.length} restaurant{filtered.length !== 1 ? 's' : ''} found</Text>
              {search && (
                <TouchableOpacity onPress={() => { setSearch(''); setActiveFilter('all'); }} style={styles.clearBtn}>
                  <Ionicons name="close-circle" size={13} color="#FF7A3C" />
                  <Text style={styles.clearBtnText}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {loading ? (
            <View style={styles.grid}>
              {[0, 1, 2, 3, 4, 5].map((i) => <SkeletonCard key={i} index={i} />)}
            </View>
          ) : filtered.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🔍</Text>
              <Text style={styles.emptyTitle}>No restaurants found</Text>
              <Text style={styles.emptySub}>Try different search terms or filters</Text>
              <TouchableOpacity style={styles.emptyBtn} onPress={() => { setSearch(''); setActiveFilter('all'); }} activeOpacity={0.85}>
                <LinearGradient colors={['#FF9347', '#FF7A3C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.emptyBtnGrad}>
                  <Text style={styles.emptyBtnText}>View All Restaurants</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.grid}>
              {filtered.map((res, index) => (
                <RestaurantCard key={res.id} restaurant={res} onSelect={onSelect} index={index} contentAnim={contentAnim} API_HOST={API_HOST} />
              ))}
            </View>
          )}
          <View style={{ height: 40 }} />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  headerWrapper: { zIndex: 10 },
  header: { paddingHorizontal: 20, paddingBottom: 24, overflow: 'hidden' },
  headerCurve: { position: 'absolute', bottom: -1, left: 0, right: 0, height: 28, backgroundColor: '#F5F6FA', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12, marginTop: 4 },
  headerIconBox: { width: 44, height: 44, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)' },
  headerIconEmoji: { fontSize: 22 },
  headerTextArea: { flex: 1 },
  headerTag: { fontSize: 11, color: 'rgba(255,255,255,0.75)', fontWeight: '600', letterSpacing: 0.5, marginBottom: 2 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  headerBadge: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  headerBadgeText: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  headerBadgeSub: { fontSize: 9, color: 'rgba(255,255,255,0.75)', fontWeight: '500' },
  headerSub: { fontSize: 13, color: 'rgba(255,255,255,0.82)', marginBottom: 16, fontWeight: '400' },
  statsRow: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 16, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
  statItem: { flex: 1, alignItems: 'center', gap: 2 },
  statEmoji: { fontSize: 16, marginBottom: 2 },
  statValue: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  statLabel: { fontSize: 10, color: 'rgba(255,255,255,0.65)', fontWeight: '400' },
  statDivider: { width: 1, height: '80%', backgroundColor: 'rgba(255,255,255,0.2)', alignSelf: 'center' },
  searchBarWrapper: { borderRadius: 16 },
  searchBar: { height: 50, backgroundColor: '#FFFFFF', borderRadius: 16, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10, borderWidth: 1.5, borderColor: 'transparent', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 10, elevation: 6 },
  searchBarFocused: { borderColor: '#FF7A3C', shadowColor: '#FF7A3C', shadowOpacity: 0.15 },
  searchInput: { flex: 1, fontSize: 14, color: '#212121' },
  searchMicBtn: { width: 30, height: 30, borderRadius: 9, backgroundColor: '#FFF5F0', alignItems: 'center', justifyContent: 'center' },
  scrollWrapper: { flex: 1, marginTop: -14 },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: 20, paddingHorizontal: 16 },
  filterRow: { gap: 8, paddingBottom: 16, paddingRight: 4 },
  filterChip: { borderRadius: 20, overflow: 'hidden', borderWidth: 1.5, borderColor: '#E8E8E8', backgroundColor: '#FFFFFF' },
  filterChipActive: { borderColor: 'transparent', shadowColor: '#FF7A3C', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 4 },
  filterChipGrad: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 8 },
  filterChipInner: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 8 },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#9E9E9E' },
  filterChipTextActive: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  resultsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  resultsText: { fontSize: 13, fontWeight: '500', color: '#9E9E9E' },
  clearBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFF5F0', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  clearBtnText: { fontSize: 12, fontWeight: '600', color: '#FF7A3C' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  card: { width: COLUMN_WIDTH, backgroundColor: '#FFFFFF', borderRadius: 20, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 3, position: 'relative' },
  cardClosed: { opacity: 0.65 },
  emojiBox: { width: '100%', height: 110, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative' },
  emojiBoxCircle: { position: 'absolute', width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.5)', top: -25, right: -20 },
  logoImage: { width: 70, height: 70, borderRadius: 18, zIndex: 1 },
  resEmoji: { fontSize: 48, zIndex: 1 },
  openBadge: { position: 'absolute', top: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  openDot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#FFFFFF' },
  openBadgeText: { fontSize: 9, fontWeight: '700', color: '#FFFFFF', textTransform: 'uppercase', letterSpacing: 0.3 },
  cardContent: { padding: 12 },
  resName: { fontSize: 14, fontWeight: '700', color: '#212121', marginBottom: 2 },
  resCategory: { fontSize: 11, color: '#9E9E9E', marginBottom: 8 },
  resInfo: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  ratingBox: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ratingTxt: { fontSize: 11, fontWeight: '700', color: '#212121' },
  infoDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#BDBDBD' },
  distTxt: { fontSize: 11, color: '#9E9E9E', fontWeight: '500' },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  feeChip: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#FFF5F0', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7 },
  feeText: { fontSize: 10, fontWeight: '600', color: '#FF7A3C' },
  timeChip: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#F5F5F5', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7 },
  timeText: { fontSize: 10, fontWeight: '500', color: '#9E9E9E' },
  cardArrow: { position: 'absolute', bottom: 12, right: 12 },
  skeletonEmoji: { width: '100%', height: 110, backgroundColor: '#F0F0F0', marginBottom: 0 },
  skeletonTitle: { height: 14, width: '75%', backgroundColor: '#EEEEEE', borderRadius: 6, margin: 12, marginBottom: 6 },
  skeletonSub: { height: 10, width: '55%', backgroundColor: '#F5F5F5', borderRadius: 5, marginHorizontal: 12, marginBottom: 10 },
  skeletonBottom: { height: 28, backgroundColor: '#F5F5F5', borderRadius: 6, margin: 12, marginTop: 0 },
  emptyState: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 40 },
  emptyEmoji: { fontSize: 56, marginBottom: 16 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: '#424242', marginBottom: 8, textAlign: 'center' },
  emptySub: { fontSize: 14, color: '#9E9E9E', textAlign: 'center', lineHeight: 20, marginBottom: 24 },
  emptyBtn: { borderRadius: 14, overflow: 'hidden' },
  emptyBtnGrad: { paddingHorizontal: 28, paddingVertical: 14, borderRadius: 14 },
  emptyBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});
