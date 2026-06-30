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
  Image,
  ImageBackground,
} from 'react-native';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useCart } from '../../context/CartContext';
import FooterNav from '../../components/FooterNav';
import { customerDisplayName } from '../../constants/headerDisplay';
import { API } from '../../config/api';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const API_HOST = (() => {
  const env = String(process.env.EXPO_PUBLIC_API_URL || '').trim();
  if (env) return env.replace(/\/$/, '');
  const host =
    Constants.expoGoConfig?.debuggerHost ||
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    '';
  const ip = String(host).split(':')[0];
  return ip ? `http://${ip}:4000` : 'http://localhost:4000';
})();

function resolveMediaUrl(path?: string | null): string | undefined {
  if (!path || !String(path).trim()) return undefined;
  const p = String(path).trim();
  if (p.startsWith('http')) return p;
  return `${API_HOST}${p.startsWith('/') ? '' : '/'}${p}`;
}
const STATUSBAR_HEIGHT =
  StatusBar.currentHeight || (Platform.OS === 'ios' ? 44 : 0);

// ─── Types ────────────────────────────────────────────────────────
type OrderType = 'delivery' | 'takeaway' | 'dine_in';

interface OfferItem {
  id: string;
  name: string;
  emoji: string;
  originalPrice: number;
  offerPrice: number;
  portion?: string;
  quantity: number;
}

interface Offer {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  badge: string;
  badgeType: 'hot' | 'new' | 'limited' | 'best';
  originalPrice: number;
  offerPrice: number;
  savingAmount: number;
  savingPercent: number;
  emoji: string;
  /** Server path or absolute URL — full-bleed hero when set */
  imageUrl?: string | null;
  gradient: string[];
  validUntil: string;
  minOrder: number;
  maxUses: number;
  usedCount: number;
  promoCode?: string;
  terms: string[];
  includedItems: OfferItem[];
  isPopular: boolean;
  orderTypes: OrderType[];
  prepTime: string;
}

// ─── Mock Offers Data ─────────────────────────────────────────────
const MOCK_OFFERS: Record<string, Offer> = {
  '1': {
    id: '1',
    title: 'Combo Deal',
    subtitle: 'Rice + Curry + Drink',
    description: 'Our best-selling combo! A hearty portion of fragrant rice with your choice of curry, paired with a refreshing chilled drink. Perfect for a complete meal experience.',
    badge: 'Save 30%',
    badgeType: 'hot',
    originalPrice: 1800,
    offerPrice: 1250,
    savingAmount: 550,
    savingPercent: 30,
    emoji: '🍱',
    gradient: ['#FF9347', '#FF7A3C', '#FF6B2B'],
    validUntil: '2h 30m',
    minOrder: 0,
    maxUses: 100,
    usedCount: 67,
    promoCode: 'COMBO30',
    terms: [
      'Valid for dine-in and delivery only',
      'Cannot be combined with other offers',
      'Limited to one per customer per day',
      'Subject to item availability',
    ],
    includedItems: [
      {
        id: 'i1', name: 'Chicken Fried Rice', emoji: '🍚',
        originalPrice: 450, offerPrice: 350, portion: 'Full', quantity: 1,
      },
      {
        id: 'i2', name: 'Chicken Curry', emoji: '🍛',
        originalPrice: 380, offerPrice: 280, portion: 'Regular', quantity: 1,
      },
      {
        id: 'i3', name: 'Fresh Juice', emoji: '🥤',
        originalPrice: 280, offerPrice: 180, portion: 'Large', quantity: 1,
      },
    ],
    isPopular: true,
    orderTypes: ['delivery', 'dine_in'],
    prepTime: '20-25 mins',
  },
  '2': {
    id: '2',
    title: 'Family Pack',
    subtitle: '2 Large Mains + 2 Sides',
    description: 'Feed the whole family! Two generous large main dishes with two side portions. Perfect for a family gathering or sharing with friends.',
    badge: 'Save 25%',
    badgeType: 'best',
    originalPrice: 3200,
    offerPrice: 2400,
    savingAmount: 800,
    savingPercent: 25,
    emoji: '👨👩👧👦',
    gradient: ['#667eea', '#764ba2', '#6B3FA0'],
    validUntil: '5h 00m',
    minOrder: 0,
    maxUses: 50,
    usedCount: 23,
    promoCode: 'FAMILY25',
    terms: [
      'Valid for delivery and takeaway',
      'Minimum 2 persons',
      'Available all day',
      'Subject to availability',
    ],
    includedItems: [
      {
        id: 'i4', name: 'Seafood Kottu', emoji: '🥘',
        originalPrice: 750, offerPrice: 600, portion: 'Large', quantity: 1,
      },
      {
        id: 'i5', name: 'BBQ Chicken Pizza', emoji: '🍕',
        originalPrice: 1200, offerPrice: 950, portion: 'Large', quantity: 1,
      },
      {
        id: 'i6', name: 'Garlic Bread', emoji: '🥖',
        originalPrice: 350, offerPrice: 250, portion: 'Regular', quantity: 2,
      },
    ],
    isPopular: false,
    orderTypes: ['delivery', 'takeaway'],
    prepTime: '30-35 mins',
  },
  '3': {
    id: '3',
    title: 'Buy 1 Get 1',
    subtitle: 'All Kottu varieties',
    description: 'Double the pleasure! Order any Kottu from our menu and get a second one absolutely FREE. A great deal for Kottu lovers!',
    badge: 'BOGO',
    badgeType: 'limited',
    originalPrice: 900,
    offerPrice: 450,
    savingAmount: 450,
    savingPercent: 50,
    emoji: '🥘',
    gradient: ['#11998e', '#38ef7d', '#00C853'],
    validUntil: '3h 15m',
    minOrder: 0,
    maxUses: 30,
    usedCount: 18,
    promoCode: 'BOGO50',
    terms: [
      'Buy one Kottu, get one of equal or lesser value free',
      'Valid for all Kottu varieties',
      'Dine-in only',
      'One offer per table',
    ],
    includedItems: [
      {
        id: 'i7', name: 'Chicken Kottu', emoji: '🫕',
        originalPrice: 550, offerPrice: 550, portion: 'Full', quantity: 1,
      },
      {
        id: 'i8', name: 'Egg Kottu', emoji: '🥘',
        originalPrice: 380, offerPrice: 0, portion: 'Full', quantity: 1,
      },
    ],
    isPopular: true,
    orderTypes: ['dine_in'],
    prepTime: '15-20 mins',
  },
  '4': {
    id: '4',
    title: 'Lunch Special',
    subtitle: 'Weekdays 12-3pm',
    description: 'Our famous weekday lunch special! A balanced meal with a main dish, fresh salad, and dessert at an unbeatable price.',
    badge: 'Save 29%',
    badgeType: 'new',
    originalPrice: 1200,
    offerPrice: 850,
    savingAmount: 350,
    savingPercent: 29,
    emoji: '🍛',
    gradient: ['#f093fb', '#f5576c', '#C62A87'],
    validUntil: '1h 45m',
    minOrder: 0,
    maxUses: 80,
    usedCount: 45,
    promoCode: 'LUNCH29',
    terms: [
      'Valid weekdays only (Mon-Fri)',
      'Available 12:00 PM - 3:00 PM',
      'Dine-in and takeaway',
      'One per person',
    ],
    includedItems: [
      {
        id: 'i9', name: 'Prawn Fried Rice', emoji: '🍤',
        originalPrice: 650, offerPrice: 500, portion: 'Full', quantity: 1,
      },
      {
        id: 'i10', name: 'Garden Salad', emoji: '🥗',
        originalPrice: 280, offerPrice: 150, portion: 'Regular', quantity: 1,
      },
      {
        id: 'i11', name: 'Ice Cream', emoji: '🍨',
        originalPrice: 250, offerPrice: 200, portion: 'Single', quantity: 1,
      },
    ],
    isPopular: false,
    orderTypes: ['delivery', 'takeaway', 'dine_in'],
    prepTime: '25-30 mins',
  },
};

// ─── All Offers List (for browse section) ─────────────────────────
const ALL_OFFERS = Object.values(MOCK_OFFERS);

// ─── Helpers ──────────────────────────────────────────────────────
const getGreeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { text: 'Good Morning', icon: '☀️' };
  if (h >= 12 && h < 17) return { text: 'Good Afternoon', icon: '🌤️' };
  if (h >= 17 && h < 21) return { text: 'Good Evening', icon: '🌆' };
  return { text: 'Good Night', icon: '🌙' };
};

const getBadgeConfig = (badgeType: string) => {
  switch (badgeType) {
    case 'hot': return { bg: '#FF5252', icon: '🔥', label: 'HOT DEAL' };
    case 'new': return { bg: '#2196F3', icon: '✨', label: 'NEW' };
    case 'limited': return { bg: '#FF9800', icon: '⚡', label: 'LIMITED' };
    case 'best': return { bg: '#9C27B0', icon: '⭐', label: 'BEST VALUE' };
    default: return { bg: '#4CAF50', icon: '🎯', label: 'OFFER' };
  }
};

const getOrderTypeConfig = (type: OrderType) => {
  switch (type) {
    case 'delivery': return { emoji: '🛵', label: 'Delivery', color: '#FF7A3C' };
    case 'takeaway': return { emoji: '🥡', label: 'Takeaway', color: '#667eea' };
    case 'dine_in': return { emoji: '🍽️', label: 'Dine-In', color: '#11998e' };
  }
};

// ─── Floating Circle ──────────────────────────────────────────────
const FloatingCircle = ({
  size, style, delay,
}: { size: number; style: any; delay: number }) => {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 4000, delay, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 4000, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -20] });
  return (
    <Animated.View style={[{
      position: 'absolute', width: size, height: size,
      borderRadius: size / 2, backgroundColor: 'rgba(255,255,255,1)',
      transform: [{ translateY }],
    }, style]} />
  );
};

// ══════════════════════════════════════════════════════════════════
// HEADER
// ══════════════════════════════════════════════════════════════════
const OffersHeader = ({
  customerName,
  restaurantName,
  cartCount,
  onBack,
  onCartPress,
  onNotificationPress,
  headerAnim,
}: {
  customerName: string;
  restaurantName: string;
  cartCount: number;
  onBack: () => void;
  onCartPress: () => void;
  onNotificationPress: () => void;
  headerAnim: Animated.Value;
}) => {
  const greeting = getGreeting();
  const titleName = customerDisplayName(customerName);
  const initial = titleName.charAt(0).toUpperCase();
  const translateY = headerAnim.interpolate({
    inputRange: [0, 1], outputRange: [-80, 0],
  });

  return (
    <Animated.View style={[
      styles.headerWrapper,
      { opacity: headerAnim, transform: [{ translateY }] },
    ]}>
      <LinearGradient
        colors={['#FF6B35', '#FF9347', '#FF9A5C']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <FloatingCircle size={180} style={{ top: -60, right: -50, opacity: 0.1 }} delay={0} />
        <FloatingCircle size={100} style={{ top: 30, left: -30, opacity: 0.08 }} delay={1200} />
        <FloatingCircle size={60} style={{ bottom: 30, right: 90, opacity: 0.12 }} delay={600} />
        <FloatingCircle size={45} style={{ top: 20, right: 130, opacity: 0.07 }} delay={1800} />

        <View style={{ height: STATUSBAR_HEIGHT }} />

        <View style={styles.headerTopRow}>
          <View style={styles.headerLeft}>
            <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.8}>
              <View style={styles.backBtnInner}>
                <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
              </View>
            </TouchableOpacity>
            <LinearGradient
              colors={['rgba(255,255,255,0.35)', 'rgba(255,255,255,0.18)']}
              style={styles.profileAvatar}
            >
              <Text style={styles.profileInitial}>{initial}</Text>
            </LinearGradient>
            <View style={styles.profileNameArea}>
              <View style={styles.greetingRow}>
                <Text style={styles.greetingIcon}>{greeting.icon}</Text>
                <Text style={styles.greetingText}>{greeting.text}</Text>
              </View>
              <Text style={styles.profileName} numberOfLines={1}>{titleName}</Text>
              <Text style={styles.headerRestaurantSub} numberOfLines={1}>{restaurantName}</Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            <View style={styles.iconsRow}>
              <TouchableOpacity style={styles.iconBtn} onPress={onNotificationPress} activeOpacity={0.8}>
                <Ionicons name="notifications-outline" size={21} color="#FFFFFF" />
                <View style={styles.notifDot} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconBtn} onPress={onCartPress} activeOpacity={0.8}>
                <Ionicons name="cart-outline" size={21} color="#FFFFFF" />
                {cartCount > 0 && (
                  <View style={styles.cartBadge}>
                    <Text style={styles.cartBadgeText}>{cartCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.headerTitleBlock}>
          <Text style={styles.headerScreenTitle}>Special Offers</Text>
          <Text style={styles.headerScreenSub}>Deals & promos for you</Text>
        </View>

        <View style={{ height: 10 }} />
      </LinearGradient>
      <View style={styles.headerCurve} />
    </Animated.View>
  );
};

/** Offer hero + timer — full-bleed image when `imageUrl` is set; else gradient (no side emoji). */
const OfferHeroScroll = ({ offer }: { offer: Offer }) => {
  const savingAnim = useRef(new Animated.Value(0)).current;
  const imgUri = resolveMediaUrl(offer.imageUrl);
  useEffect(() => {
    Animated.spring(savingAnim, {
      toValue: 1, friction: 6, tension: 80, useNativeDriver: true,
    }).start();
  }, [offer.id]);

  const detailBlock = (
    <Animated.View style={[styles.offerHeroDetailBlock, { transform: [{ scale: savingAnim }] }]}>
      <View style={[
        styles.selectedHeroBadge,
        { backgroundColor: getBadgeConfig(offer.badgeType).bg },
      ]}>
        <Text style={styles.selectedHeroBadgeIcon}>
          {getBadgeConfig(offer.badgeType).icon}
        </Text>
        <Text style={styles.selectedHeroBadgeText}>
          {getBadgeConfig(offer.badgeType).label}
        </Text>
      </View>
      <Text style={styles.selectedHeroTitle}>{offer.title}</Text>
      <Text style={styles.selectedHeroSubtitle}>{offer.subtitle}</Text>
      <View style={styles.selectedHeroPriceRow}>
        <View>
          <Text style={styles.selectedHeroOldPrice}>
            LKR {offer.originalPrice.toLocaleString()}
          </Text>
          <Text style={styles.selectedHeroNewPrice}>
            LKR {offer.offerPrice.toLocaleString()}
          </Text>
        </View>
        <View style={styles.selectedHeroSaveBadge}>
          <Text style={styles.selectedHeroSaveLabel}>YOU SAVE</Text>
          <Text style={styles.selectedHeroSaveAmount}>
            LKR {offer.savingAmount.toLocaleString()}
          </Text>
          <Text style={styles.selectedHeroSavePercent}>
            {offer.savingPercent}% OFF
          </Text>
        </View>
      </View>
    </Animated.View>
  );

  return (
    <View style={styles.offerHeroScrollOuter}>
      {imgUri ? (
        <View style={styles.offerHeroScrollCard}>
          <ImageBackground
            source={{ uri: imgUri }}
            style={styles.offerHeroImageBg}
            imageStyle={styles.offerHeroImageStyle}
          >
            <LinearGradient
              colors={['rgba(0,0,0,0.1)', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.82)']}
              locations={[0, 0.45, 1]}
              style={StyleSheet.absoluteFill}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
            />
            <View style={styles.offerHeroImageInner}>
              {detailBlock}
            </View>
          </ImageBackground>
          <View style={[styles.timerBarInCard, styles.timerBarOnImage]}>
            <Ionicons name="time-outline" size={14} color="rgba(255,255,255,0.95)" />
            <Text style={styles.timerBarText}>
              Expires in {offer.validUntil}
            </Text>
            <View style={styles.timerBarRight}>
              <View style={styles.timerLimitBar}>
                <View
                  style={[
                    styles.timerLimitFill,
                    { width: `${(offer.usedCount / offer.maxUses) * 100}%` },
                  ]}
                />
              </View>
              <Text style={styles.timerLimitText}>
                {offer.maxUses - offer.usedCount} left
              </Text>
            </View>
          </View>
        </View>
      ) : (
        <LinearGradient
          colors={offer.gradient as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.offerHeroScrollCard, styles.offerHeroScrollCardGradient]}
        >
          <Animated.View style={[styles.offerHeroGradientInner, styles.offerHeroInner, { transform: [{ scale: savingAnim }] }]}>
            {detailBlock}
          </Animated.View>
          <View style={[styles.timerBarInCard, styles.timerBarGradientInset]}>
            <Ionicons name="time-outline" size={14} color="rgba(255,255,255,0.95)" />
            <Text style={styles.timerBarText}>
              Expires in {offer.validUntil}
            </Text>
            <View style={styles.timerBarRight}>
              <View style={styles.timerLimitBar}>
                <View
                  style={[
                    styles.timerLimitFill,
                    { width: `${(offer.usedCount / offer.maxUses) * 100}%` },
                  ]}
                />
              </View>
              <Text style={styles.timerLimitText}>
                {offer.maxUses - offer.usedCount} left
              </Text>
            </View>
          </View>
        </LinearGradient>
      )}
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════
// OFFER CARD (for list)
// ══════════════════════════════════════════════════════════════════
const OfferCard = ({
  offer,
  isSelected,
  onSelect,
  index,
}: {
  offer: Offer;
  isSelected: boolean;
  onSelect: (offer: Offer) => void;
  index: number;
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const badgeConfig = getBadgeConfig(offer.badgeType);

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: 1, friction: 8, tension: 60,
      delay: index * 80, useNativeDriver: true,
    }).start();
  }, []);

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.96, duration: 80, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 5, useNativeDriver: true }),
    ]).start();
    onSelect(offer);
  };

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1], outputRange: [30, 0],
  });

  const progress = (offer.usedCount / offer.maxUses) * 100;
  const cardImg = resolveMediaUrl(offer.imageUrl);

  return (
    <Animated.View style={[
      styles.offerCardWrapper,
      {
        opacity: slideAnim,
        transform: [{ translateY }, { scale: scaleAnim }],
      },
    ]}>
      <TouchableOpacity onPress={handlePress} activeOpacity={0.92}>
        <View style={[
          styles.offerCard,
          isSelected && styles.offerCardSelected,
        ]}>
          {/* Selected indicator */}
          {isSelected && (
            <View style={styles.offerCardSelectedLine}>
              <LinearGradient
                colors={offer.gradient as any}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFillObject}
              />
            </View>
          )}

          {cardImg ? (
            <View style={styles.offerCardImageBanner}>
              <Image source={{ uri: cardImg }} style={styles.offerCardImageBannerImg} resizeMode="cover" />
              <LinearGradient
                colors={['transparent', 'rgba(0,0,0,0.65)']}
                style={styles.offerCardImageBannerGrad}
              />
              <View style={styles.offerCardImageBannerBadge}>
                <View style={[styles.offerCardBadge, { backgroundColor: badgeConfig.bg }]}>
                  <Text style={styles.offerCardBadgeIcon}>{badgeConfig.icon}</Text>
                  <Text style={styles.offerCardBadgeText}>{offer.badge}</Text>
                </View>
              </View>
            </View>
          ) : null}

          {/* Main content */}
          <View style={[styles.offerCardMain, cardImg && styles.offerCardMainNoEmoji]}>
            {!cardImg && (
            <LinearGradient
              colors={offer.gradient as any}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={styles.offerCardEmoji}
            >
              <View style={styles.offerCardEmojiCircle} />
              <Text style={styles.offerCardEmojiText}>{offer.emoji}</Text>
            </LinearGradient>
            )}

            {/* Center: Info */}
            <View style={styles.offerCardInfo}>
              {/* Badge + Timer row */}
              <View style={styles.offerCardTopRow}>
                {!cardImg && (
                <View style={[styles.offerCardBadge, { backgroundColor: badgeConfig.bg }]}>
                  <Text style={styles.offerCardBadgeIcon}>{badgeConfig.icon}</Text>
                  <Text style={styles.offerCardBadgeText}>{offer.badge}</Text>
                </View>
                )}
                {cardImg ? <View style={{ flex: 1 }} /> : null}
                <View style={styles.offerCardTimer}>
                  <Ionicons name="time-outline" size={11} color="#9E9E9E" />
                  <Text style={styles.offerCardTimerText}>{offer.validUntil}</Text>
                </View>
              </View>

              <Text style={styles.offerCardTitle}>{offer.title}</Text>
              <Text style={styles.offerCardSubtitle} numberOfLines={1}>
                {offer.subtitle}
              </Text>

              {/* Price row */}
              <View style={styles.offerCardPriceRow}>
                <Text style={styles.offerCardOldPrice}>
                  LKR {offer.originalPrice.toLocaleString()}
                </Text>
                <Text style={styles.offerCardArrow}>→</Text>
                <Text style={styles.offerCardNewPrice}>
                  LKR {offer.offerPrice.toLocaleString()}
                </Text>
              </View>

              {/* Progress bar */}
              <View style={styles.offerCardProgressRow}>
                <View style={styles.offerCardProgressBg}>
                  <View
                    style={[
                      styles.offerCardProgressFill,
                      {
                        width: `${progress}%`,
                        backgroundColor: offer.gradient[0],
                      },
                    ]}
                  />
                </View>
                <Text style={styles.offerCardProgressText}>
                  {offer.maxUses - offer.usedCount} left
                </Text>
              </View>
            </View>

            {/* Right: Save badge + Arrow */}
            <View style={styles.offerCardRight}>
              <LinearGradient
                colors={offer.gradient as any}
                start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}
                style={styles.offerCardSaveBadge}
              >
                <Text style={styles.offerCardSavePercent}>
                  {offer.savingPercent}%
                </Text>
                <Text style={styles.offerCardSaveOff}>OFF</Text>
              </LinearGradient>
              <Ionicons
                name={isSelected ? 'checkmark-circle' : 'chevron-forward'}
                size={18}
                color={isSelected ? offer.gradient[0] : '#BDBDBD'}
              />
            </View>
          </View>

          {/* Bottom: Order types */}
          <View style={styles.offerCardFooter}>
            {offer.orderTypes.map((type) => {
              const typeConf = getOrderTypeConfig(type);
              return (
                <View key={type} style={[
                  styles.offerCardTypeChip,
                  { backgroundColor: typeConf.color + '15' },
                ]}>
                  <Text style={styles.offerCardTypeEmoji}>{typeConf.emoji}</Text>
                  <Text style={[
                    styles.offerCardTypeText, { color: typeConf.color },
                  ]}>
                    {typeConf.label}
                  </Text>
                </View>
              );
            })}
            <View style={styles.offerCardPrepChip}>
              <Ionicons name="time-outline" size={11} color="#9E9E9E" />
              <Text style={styles.offerCardPrepText}>{offer.prepTime}</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// OFFER DETAIL (selected offer full detail)
// ══════════════════════════════════════════════════════════════════
const OfferDetail = ({
  offer,
  contentAnim,
}: {
  offer: Offer;
  contentAnim: Animated.Value;
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const badgeConfig = getBadgeConfig(offer.badgeType);

  const translateY = contentAnim.interpolate({
    inputRange: [0, 1], outputRange: [40, 0],
  });

  const handleCopyCode = () => {
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <Animated.View style={[
      styles.detailWrapper,
      { opacity: contentAnim, transform: [{ translateY }] },
    ]}>
      {/* Description */}
      <View style={styles.detailSection}>
        <Text style={styles.detailSectionTitle}>About This Offer</Text>
        <View style={styles.detailDescCard}>
          <Text style={styles.detailDescription}>{offer.description}</Text>
        </View>
      </View>

      {/* Included items */}
      <View style={styles.detailSection}>
        <Text style={styles.detailSectionTitle}>What&apos;s Included</Text>
        <View style={styles.detailIncludedCard}>
          {offer.includedItems.map((item, i) => (
            <View
              key={item.id}
              style={[
                styles.includedItem,
                i < offer.includedItems.length - 1 && styles.includedItemBorder,
              ]}
            >
              {/* Emoji */}
              <LinearGradient
                colors={['#FFF5F0', '#FFE8D9']}
                style={styles.includedItemEmoji}
              >
                <Text style={styles.includedItemEmojiText}>{item.emoji}</Text>
              </LinearGradient>

              {/* Info */}
              <View style={styles.includedItemInfo}>
                <Text style={styles.includedItemName}>{item.name}</Text>
                <View style={styles.includedItemMeta}>
                  {item.portion && (
                    <View style={styles.includedItemPortionBadge}>
                      <Text style={styles.includedItemPortionText}>
                        {item.portion}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.includedItemQty}>
                    × {item.quantity}
                  </Text>
                </View>
              </View>

              {/* Price */}
              <View style={styles.includedItemPrices}>
                {item.originalPrice !== item.offerPrice && item.offerPrice > 0 && (
                  <Text style={styles.includedItemOldPrice}>
                    LKR {item.originalPrice.toLocaleString()}
                  </Text>
                )}
                <Text style={[
                  styles.includedItemNewPrice,
                  { color: offer.gradient[0] },
                ]}>
                  {item.offerPrice === 0
                    ? 'FREE'
                    : `LKR ${item.offerPrice.toLocaleString()}`}
                </Text>
              </View>
            </View>
          ))}

          {/* Total saving */}
          <LinearGradient
            colors={[offer.gradient[0] + '15', offer.gradient[0] + '08']}
            style={styles.includedSavingRow}
          >
            <View style={styles.includedSavingLeft}>
              <Ionicons name="pricetag" size={16} color={offer.gradient[0]} />
              <Text style={[styles.includedSavingLabel, { color: offer.gradient[0] }]}>
                Total Saving
              </Text>
            </View>
            <Text style={[styles.includedSavingAmount, { color: offer.gradient[0] }]}>
              LKR {offer.savingAmount.toLocaleString()} ({offer.savingPercent}% OFF)
            </Text>
          </LinearGradient>
        </View>
      </View>

      {/* Promo code */}
      {offer.promoCode && (
        <View style={styles.detailSection}>
          <Text style={styles.detailSectionTitle}>Promo Code</Text>
          <TouchableOpacity
            style={styles.promoCodeCard}
            onPress={handleCopyCode}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={[offer.gradient[0] + '15', offer.gradient[0] + '08']}
              style={styles.promoCodeGrad}
            >
              <View style={styles.promoCodeLeft}>
                <Ionicons
                  name="pricetag-outline"
                  size={20}
                  color={offer.gradient[0]}
                />
                <View>
                  <Text style={styles.promoCodeLabel}>Use code at checkout</Text>
                  <Text style={[styles.promoCodeValue, { color: offer.gradient[0] }]}>
                    {offer.promoCode}
                  </Text>
                </View>
              </View>
              <View style={[
                styles.promoCodeCopyBtn,
                { backgroundColor: offer.gradient[0] + (copiedCode ? 'FF' : '25') },
              ]}>
                <Ionicons
                  name={copiedCode ? 'checkmark' : 'copy-outline'}
                  size={16}
                  color={copiedCode ? '#FFFFFF' : offer.gradient[0]}
                />
                <Text style={[
                  styles.promoCodeCopyText,
                  { color: copiedCode ? '#FFFFFF' : offer.gradient[0] },
                ]}>
                  {copiedCode ? 'Copied!' : 'Copy'}
                </Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}

      {/* Order types */}
      <View style={styles.detailSection}>
        <Text style={styles.detailSectionTitle}>Available For</Text>
        <View style={styles.orderTypesCard}>
          {(['delivery', 'takeaway', 'dine_in'] as OrderType[]).map((type) => {
            const typeConf = getOrderTypeConfig(type);
            const isAvailable = offer.orderTypes.includes(type);
            return (
              <View
                key={type}
                style={[
                  styles.orderTypeItem,
                  !isAvailable && styles.orderTypeItemUnavailable,
                ]}
              >
                <View style={[
                  styles.orderTypeIconBox,
                  {
                    backgroundColor: isAvailable
                      ? typeConf.color + '15'
                      : '#F5F5F5',
                  },
                ]}>
                  <Text style={[
                    styles.orderTypeEmoji,
                    { opacity: isAvailable ? 1 : 0.3 },
                  ]}>
                    {typeConf.emoji}
                  </Text>
                </View>
                <Text style={[
                  styles.orderTypeLabel,
                  { color: isAvailable ? typeConf.color : '#BDBDBD' },
                ]}>
                  {typeConf.label}
                </Text>
                <Ionicons
                  name={isAvailable ? 'checkmark-circle' : 'close-circle'}
                  size={16}
                  color={isAvailable ? typeConf.color : '#BDBDBD'}
                />
              </View>
            );
          })}
        </View>
      </View>

      {/* Price breakdown */}
      <View style={styles.detailSection}>
        <Text style={styles.detailSectionTitle}>Price Breakdown</Text>
        <View style={styles.priceBreakdownCard}>
          <View style={styles.priceBreakdownRow}>
            <Text style={styles.priceBreakdownLabel}>Original Price</Text>
            <Text style={styles.priceBreakdownOld}>
              LKR {offer.originalPrice.toLocaleString()}
            </Text>
          </View>
          <View style={styles.priceBreakdownRow}>
            <Text style={[styles.priceBreakdownLabel, { color: '#4CAF50' }]}>
              Discount ({offer.savingPercent}%)
            </Text>
            <Text style={styles.priceBreakdownSaving}>
              - LKR {offer.savingAmount.toLocaleString()}
            </Text>
          </View>
          <View style={styles.priceBreakdownDivider} />
          <View style={styles.priceBreakdownRow}>
            <Text style={styles.priceBreakdownTotalLabel}>You Pay</Text>
            <View style={styles.priceBreakdownTotalRight}>
              <Text style={styles.priceBreakdownCurrency}>LKR</Text>
              <Text style={[
                styles.priceBreakdownTotal,
                { color: offer.gradient[0] },
              ]}>
                {offer.offerPrice.toLocaleString()}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Terms */}
      <View style={styles.detailSection}>
        <Text style={styles.detailSectionTitle}>Terms & Conditions</Text>
        <View style={styles.termsCard}>
          {offer.terms.map((term, i) => (
            <View key={i} style={[
              styles.termRow,
              i < offer.terms.length - 1 && styles.termRowBorder,
            ]}>
              <View style={[styles.termBullet, { backgroundColor: offer.gradient[0] + '30' }]}>
                <Text style={[styles.termBulletText, { color: offer.gradient[0] }]}>
                  {i + 1}
                </Text>
              </View>
              <Text style={styles.termText}>{term}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Validity info */}
      <View style={styles.detailSection}>
        <View style={styles.validityCard}>
          <View style={styles.validityItem}>
            <Ionicons name="time-outline" size={16} color="#9E9E9E" />
            <Text style={styles.validityLabel}>Expires in</Text>
            <Text style={styles.validityValue}>{offer.validUntil}</Text>
          </View>
          <View style={styles.validityDivider} />
          <View style={styles.validityItem}>
            <Ionicons name="people-outline" size={16} color="#9E9E9E" />
            <Text style={styles.validityLabel}>Remaining</Text>
            <Text style={styles.validityValue}>
              {offer.maxUses - offer.usedCount} uses
            </Text>
          </View>
          <View style={styles.validityDivider} />
          <View style={styles.validityItem}>
            <Ionicons name="timer-outline" size={16} color="#9E9E9E" />
            <Text style={styles.validityLabel}>Prep Time</Text>
            <Text style={styles.validityValue}>{offer.prepTime}</Text>
          </View>
        </View>
      </View>

      <View style={{ height: 140 }} />
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// ADD TO CART BUTTON
// ══════════════════════════════════════════════════════════════════
const AddToCartButton = ({
  offer,
  onPress,
}: { offer: Offer; onPress: () => void }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(100)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: 0, friction: 8, tension: 60, useNativeDriver: true,
    }).start();
  }, [offer.id]);

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.96, duration: 80, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 5, useNativeDriver: true }),
    ]).start(() => onPress());
  };

  return (
    <Animated.View style={[
      styles.addToCartWrapper,
      { transform: [{ translateY: slideAnim }] },
    ]}>
      <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
        <TouchableOpacity onPress={handlePress} activeOpacity={0.9}>
          <LinearGradient
            colors={offer.gradient as any}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.addToCartBtn}
          >
            {/* Left: copy only — hero image is above; no icon/thumbnail here */}
            <View style={styles.addToCartLeft}>
              <View style={styles.addToCartTextBlock}>
                <Text style={styles.addToCartTitle}>Grab This Deal</Text>
                <Text style={styles.addToCartSub}>
                  Save LKR {offer.savingAmount.toLocaleString()}
                </Text>
              </View>
            </View>

            {/* Divider */}
            <View style={styles.addToCartDivider} />

            {/* Right: Price */}
            <View style={styles.addToCartRight}>
              <Text style={styles.addToCartCurrency}>LKR</Text>
              <Text style={styles.addToCartPrice}>
                {offer.offerPrice.toLocaleString()}
              </Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
      <View style={styles.secureRow}>
        <Ionicons name="shield-checkmark" size={13} color="#9E9E9E" />
        <Text style={styles.secureText}>
          Best price guaranteed • {offer.savingPercent}% OFF
        </Text>
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════
export default function SpecialOfferScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { 
    customerName, 
    itemCount, 
    addItem,
    restaurantName: ctxRestName,
    restaurantId,
  } = useCart();

  const restaurantName = ctxRestName || 'Eats';

  const [liveOffers, setLiveOffers] = useState<Offer[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!restaurantId || String(restaurantId).trim() === '') {
      setLiveOffers(null);
      return;
    }
    (async () => {
      try {
        const data: any = await API.getSpecialOffers(String(restaurantId));
        const rows = Array.isArray(data?.offers) ? data.offers : [];
        const mapped: Offer[] = rows.map((o: any) => ({
          id: String(o.id),
          title: o.title,
          subtitle: o.subtitle || '',
          description: o.description || '',
          badge: o.badge || '',
          badgeType: (o.badgeType || 'hot') as Offer['badgeType'],
          originalPrice: Number(o.originalPrice) || 0,
          offerPrice: Number(o.offerPrice) || 0,
          savingAmount: Number(o.savingAmount) || 0,
          savingPercent: Number(o.savingPercent) || 0,
          emoji: o.emoji || '🎁',
          imageUrl: o.imageUrl || null,
          gradient: Array.isArray(o.gradient) && o.gradient.length >= 2 ? o.gradient : ['#FF9347', '#FF7A3C', '#FF6B2B'],
          validUntil: o.validUntil || '',
          minOrder: Number(o.minOrder) || 0,
          maxUses: o.maxUses ?? 100,
          usedCount: o.usedCount ?? 0,
          promoCode: o.promoCode,
          terms: Array.isArray(o.terms) ? o.terms : [],
          includedItems: Array.isArray(o.includedItems) ? o.includedItems : [],
          isPopular: !!o.isPopular,
          orderTypes: Array.isArray(o.orderTypes) ? o.orderTypes : ['delivery', 'takeaway', 'dine_in'],
          prepTime: o.prepTime || '20-25 mins',
        }));
        if (!cancelled) setLiveOffers(mapped);
      } catch {
        if (!cancelled) setLiveOffers(null);
      }
    })();
    return () => { cancelled = true; };
  }, [restaurantId]);

  const listOffers: Offer[] = liveOffers !== null ? liveOffers : ALL_OFFERS;

  const initialOfferId = params.id as string;

  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);

  const headerAnim = useRef(new Animated.Value(0)).current;
  const contentAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(120, [
      Animated.spring(headerAnim, {
        toValue: 1, friction: 8, tension: 50, useNativeDriver: true,
      }),
      Animated.timing(contentAnim, {
        toValue: 1, duration: 400, useNativeDriver: true,
      }),
    ]).start();
  }, []);

  useEffect(() => {
    if (listOffers.length === 0) {
      setSelectedOffer(null);
      return;
    }
    setSelectedOffer((prev) => {
      if (prev && listOffers.some((o) => o.id === prev.id)) return prev;
      const fromParam = initialOfferId
        ? listOffers.find((o) => o.id === initialOfferId) ||
          MOCK_OFFERS[initialOfferId] ||
          null
        : null;
      return fromParam || listOffers[0];
    });
  }, [listOffers, initialOfferId]);

  const handleSelectOffer = (offer: Offer) => {
    setSelectedOffer(offer);
    // Reset content animation for smooth transition
    contentAnim.setValue(0);
    Animated.timing(contentAnim, {
      toValue: 1, duration: 350, useNativeDriver: true,
    }).start();
  };

  const handleAddToCart = (offer: Offer) => {
    addItem({
      id: `special-${offer.id}`,
      dishId: `special-${offer.id}`,
      name: offer.title,
      image: resolveMediaUrl(offer.imageUrl) || offer.emoji,
      portion: 'full',
      quantity: 1,
      price: offer.offerPrice,
      addons: [],
    });

    Alert.alert(
      '✅ Added to Cart!',
      `${offer.title} has been added.\nSave LKR ${offer.savingAmount.toLocaleString()}!`,
      [
        { text: 'Continue Shopping', style: 'cancel' },
        {
          text: 'View Cart',
          onPress: () => router.push('/cart/checkout' as any),
        },
      ]
    );
  };

  return (
    <View style={styles.screen}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      {/* HEADER */}
      <OffersHeader
        customerName={customerName || 'Guest'}
        restaurantName={restaurantName}
        cartCount={itemCount}
        onBack={() => router.back()}
        onCartPress={() => router.push('/cart/checkout' as any)}
        onNotificationPress={() => {}}
        headerAnim={headerAnim}
      />

      {/* SCROLL */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity: contentAnim }}>
          {selectedOffer && <OfferHeroScroll offer={selectedOffer} />}
          {/* OFFERS LIST */}
          <View style={styles.offersListSection}>
            <Text style={styles.offersListTitle}>
              {selectedOffer ? 'All Offers' : '⚡ Available Offers'}
            </Text>
            {listOffers.length === 0 && (
              <Text style={styles.offersEmptyHint}>
                No special offers for this restaurant yet. Pull to refresh later or check back soon.
              </Text>
            )}
            <View style={styles.offersList}>
              {listOffers.map((offer, i) => (
                <OfferCard
                  key={offer.id}
                  offer={offer}
                  isSelected={selectedOffer?.id === offer.id}
                  onSelect={handleSelectOffer}
                  index={i}
                />
              ))}
            </View>
          </View>

          {/* SELECTED OFFER DETAIL */}
          {selectedOffer && (
            <OfferDetail
              offer={selectedOffer}
              contentAnim={contentAnim}
            />
          )}
        </Animated.View>
      </ScrollView>

      {/* ADD TO CART BUTTON */}
      {selectedOffer && (
        <AddToCartButton
          offer={selectedOffer}
          onPress={() => handleAddToCart(selectedOffer)}
        />
      )}

      <FooterNav />
    </View>
  );
}

// ─── STYLES ──────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F6FA' },

  // Header
  headerWrapper: { zIndex: 10 },
  headerGradient: {
    paddingHorizontal: 20, paddingBottom: 14, overflow: 'hidden',
  },
  headerCurve: {
    position: 'absolute', bottom: -1, left: 0, right: 0,
    height: 28, backgroundColor: '#F5F6FA',
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
  },
  headerTopRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginTop: 8, marginBottom: 6,
  },
  headerTitleBlock: {
    paddingBottom: 4,
  },
  headerScreenTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.4,
  },
  headerScreenSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.88)',
    marginTop: 4,
  },
  offerHeroScrollOuter: {
    paddingHorizontal: 16,
    marginBottom: 12,
    marginTop: 4,
  },
  offerHeroScrollCard: {
    borderRadius: 22,
    padding: 0,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
    backgroundColor: '#1a1a1a',
  },
  offerHeroScrollCardGradient: {
    backgroundColor: 'transparent',
  },
  offerHeroImageBg: {
    width: '100%',
    minHeight: 240,
    justifyContent: 'flex-end',
  },
  offerHeroImageStyle: {
    borderRadius: 22,
  },
  offerHeroImageInner: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 16,
    paddingBottom: 12,
  },
  offerHeroGradientInner: {
    padding: 16,
    paddingBottom: 8,
  },
  offerHeroDetailBlock: {
    width: '100%',
  },
  offerHeroInner: { marginBottom: 4 },
  timerBarOnImage: {
    marginHorizontal: 0,
    marginTop: 0,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
  },
  timerBarGradientInset: {
    marginHorizontal: 16,
    marginBottom: 16,
    marginTop: 0,
  },
  timerBarInCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8,
    marginTop: 4,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  backBtn: { width: 40, height: 40, borderRadius: 12, overflow: 'hidden' },
  backBtnInner: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 12,
  },
  profileAvatar: {
    width: 44, height: 44, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.4)',
  },
  profileInitial: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  profileNameArea: { flex: 1 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 },
  greetingIcon: { fontSize: 12 },
  greetingText: { fontSize: 12, color: 'rgba(255,255,255,0.85)' },
  profileName: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  headerRestaurantSub: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.88)',
    marginTop: 2,
    maxWidth: SCREEN_WIDTH * 0.38,
  },
  headerRight: { alignItems: 'flex-end', gap: 8 },
  iconsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  notifDot: {
    position: 'absolute', top: 7, right: 7,
    width: 7, height: 7, borderRadius: 3.5,
    backgroundColor: '#FF5252',
    borderWidth: 1.5, borderColor: 'transparent',
  },
  cartBadge: {
    position: 'absolute', top: -4, right: -4,
    width: 19, height: 19, borderRadius: 9.5,
    backgroundColor: '#1A2F4F', alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: 'transparent',
  },
  cartBadgeText: { fontSize: 9, fontWeight: '800', color: '#FFFFFF' },

  // Selected Hero (legacy row layout unused when image hero)
  selectedHero: {
    flexDirection: 'column', alignItems: 'stretch', gap: 0, marginBottom: 0,
  },
  selectedHeroEmoji: {
    width: 80, height: 80, borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)',
  },
  selectedHeroEmojiText: { fontSize: 44 },
  selectedHeroContent: { flex: 1 },
  selectedHeroBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 8, marginBottom: 6,
  },
  selectedHeroBadgeIcon: { fontSize: 11 },
  selectedHeroBadgeText: {
    fontSize: 10, fontWeight: '800', color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  selectedHeroTitle: {
    fontSize: 20, fontWeight: '800', color: '#FFFFFF',
    letterSpacing: -0.3, marginBottom: 2,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  selectedHeroSubtitle: {
    fontSize: 13, color: 'rgba(255,255,255,0.8)', marginBottom: 10,
  },
  selectedHeroPriceRow: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 12,
  },
  selectedHeroOldPrice: {
    fontSize: 13, color: 'rgba(255,255,255,0.6)',
    textDecorationLine: 'line-through',
  },
  selectedHeroNewPrice: {
    fontSize: 20, fontWeight: '800', color: '#FFFFFF',
  },
  selectedHeroSaveBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 10, padding: 6, alignItems: 'center',
  },
  selectedHeroSaveLabel: {
    fontSize: 8, fontWeight: '800', color: 'rgba(255,255,255,0.7)',
    letterSpacing: 0.5,
  },
  selectedHeroSaveAmount: {
    fontSize: 13, fontWeight: '800', color: '#FFFFFF',
  },
  selectedHeroSavePercent: {
    fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.85)',
  },

  // Timer bar
  timerBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8,
  },
  timerBarText: { fontSize: 12, color: 'rgba(255,255,255,0.85)', flex: 1 },
  timerBarRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timerLimitBar: {
    width: 60, height: 4, backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 2, overflow: 'hidden',
  },
  timerLimitFill: {
    height: '100%', backgroundColor: 'rgba(255,255,255,0.7)', borderRadius: 2,
  },
  timerLimitText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },

  // Default hero
  defaultHero: { marginBottom: 8 },
  defaultHeroIconWrapper: { alignItems: 'center', marginBottom: 14 },
  defaultHeroIconOuter: {
    width: 72, height: 72, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
  },
  defaultHeroIconEmoji: { fontSize: 40 },
  defaultHeroText: { alignItems: 'center', marginBottom: 20 },
  defaultHeroTitle: {
    fontSize: 28, fontWeight: '800', color: '#FFFFFF',
    letterSpacing: -0.5, marginBottom: 6,
  },
  defaultHeroSub: {
    fontSize: 15, color: 'rgba(255,255,255,0.8)',
  },
  defaultHeroStats: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16, paddingHorizontal: 20, paddingVertical: 14,
  },
  defaultHeroStat: { flex: 1, alignItems: 'center' },
  defaultHeroStatValue: {
    fontSize: 20, fontWeight: '800', color: '#FFFFFF', marginBottom: 2,
  },
  defaultHeroStatLabel: {
    fontSize: 11, color: 'rgba(255,255,255,0.65)',
  },
  defaultHeroStatDiv: {
    width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.2)',
  },

  // Scroll
  scroll: { flex: 1, marginTop: -16 },
  scrollContent: { paddingTop: 20, paddingHorizontal: 16, paddingBottom: 150 },

  // Offers list
  offersListSection: { marginBottom: 24 },
  offersListTitle: {
    fontSize: 16, fontWeight: '700', color: '#212121',
    marginBottom: 12, letterSpacing: -0.2,
  },
  offersEmptyHint: {
    fontSize: 14,
    color: '#9E9E9E',
    marginBottom: 12,
    lineHeight: 20,
  },
  offersList: { gap: 12 },

  // Offer card
  offerCardWrapper: {},
  offerCard: {
    backgroundColor: '#FFFFFF', borderRadius: 20, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06, shadowRadius: 10, elevation: 3,
    position: 'relative',
  },
  offerCardSelected: {
    shadowColor: '#FF7A3C', shadowOpacity: 0.15, shadowRadius: 14, elevation: 6,
  },
  offerCardSelectedLine: {
    position: 'absolute', left: 0, top: 0, bottom: 0, width: 4,
  },
  offerCardMain: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14, gap: 12,
  },
  offerCardMainNoEmoji: {
    paddingTop: 12,
  },
  offerCardImageBanner: {
    height: 132,
    width: '100%',
    position: 'relative',
    backgroundColor: '#E8EAED',
  },
  offerCardImageBannerImg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  offerCardImageBannerGrad: {
    ...StyleSheet.absoluteFillObject,
  },
  offerCardImageBannerBadge: {
    position: 'absolute',
    left: 12,
    bottom: 10,
  },
  offerCardEmoji: {
    width: 72, height: 72, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden', position: 'relative',
  },
  offerCardEmojiCircle: {
    position: 'absolute', width: 60, height: 60, borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.15)', top: -10, right: -10,
  },
  offerCardEmojiText: { fontSize: 36, zIndex: 1 },
  offerCardInfo: { flex: 1 },
  offerCardTopRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 5,
  },
  offerCardBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7,
  },
  offerCardBadgeIcon: { fontSize: 10 },
  offerCardBadgeText: {
    fontSize: 9, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.3,
  },
  offerCardTimer: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
  },
  offerCardTimerText: { fontSize: 10, color: '#9E9E9E' },
  offerCardTitle: {
    fontSize: 15, fontWeight: '700', color: '#212121', marginBottom: 2,
  },
  offerCardSubtitle: {
    fontSize: 12, color: '#9E9E9E', marginBottom: 8,
  },
  offerCardPriceRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8,
  },
  offerCardOldPrice: {
    fontSize: 12, color: '#BDBDBD',
    textDecorationLine: 'line-through',
  },
  offerCardArrow: { fontSize: 12, color: '#9E9E9E' },
  offerCardNewPrice: {
    fontSize: 14, fontWeight: '800', color: '#FF7A3C',
  },
  offerCardProgressRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  offerCardProgressBg: {
    flex: 1, height: 4, backgroundColor: '#F0F0F0',
    borderRadius: 2, overflow: 'hidden',
  },
  offerCardProgressFill: { height: '100%', borderRadius: 2 },
  offerCardProgressText: { fontSize: 10, color: '#9E9E9E', width: 40 },
  offerCardRight: {
    alignItems: 'center', gap: 8,
  },
  offerCardSaveBadge: {
    paddingHorizontal: 8, paddingVertical: 6,
    borderRadius: 10, alignItems: 'center',
    minWidth: 48,
  },
  offerCardSavePercent: {
    fontSize: 15, fontWeight: '800', color: '#FFFFFF',
  },
  offerCardSaveOff: {
    fontSize: 9, fontWeight: '700', color: 'rgba(255,255,255,0.85)',
  },
  offerCardFooter: {
    flexDirection: 'row', alignItems: 'center',
    gap: 6, paddingHorizontal: 14, paddingBottom: 12, flexWrap: 'wrap',
  },
  offerCardTypeChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
  },
  offerCardTypeEmoji: { fontSize: 12 },
  offerCardTypeText: { fontSize: 11, fontWeight: '600' },
  offerCardPrepChip: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
    backgroundColor: '#F5F5F5',
  },
  offerCardPrepText: { fontSize: 10, color: '#9E9E9E' },

  // Detail sections
  detailWrapper: {},
  detailSection: { marginBottom: 20 },
  detailSectionTitle: {
    fontSize: 15, fontWeight: '700', color: '#212121',
    marginBottom: 10, letterSpacing: -0.2,
  },
  detailDescCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  detailDescription: {
    fontSize: 14, color: '#616161', lineHeight: 22,
  },

  // Included items
  detailIncludedCard: {
    backgroundColor: '#F4F6F8',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E8EAED',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  includedItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12, gap: 12,
  },
  includedItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  includedItemEmoji: {
    width: 50, height: 50, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  includedItemEmojiText: { fontSize: 26 },
  includedItemInfo: { flex: 1 },
  includedItemName: {
    fontSize: 14, fontWeight: '600', color: '#212121', marginBottom: 5,
  },
  includedItemMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  includedItemPortionBadge: {
    paddingHorizontal: 8, paddingVertical: 2,
    borderRadius: 6, backgroundColor: '#E8F5E9',
  },
  includedItemPortionText: {
    fontSize: 10, fontWeight: '700', color: '#2E7D32',
  },
  includedItemQty: { fontSize: 12, color: '#9E9E9E' },
  includedItemPrices: { alignItems: 'flex-end' },
  includedItemOldPrice: {
    fontSize: 11, color: '#BDBDBD',
    textDecorationLine: 'line-through', marginBottom: 2,
  },
  includedItemNewPrice: { fontSize: 14, fontWeight: '800' },
  includedSavingRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
  },
  includedSavingLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  includedSavingLabel: { fontSize: 13, fontWeight: '700' },
  includedSavingAmount: { fontSize: 13, fontWeight: '800' },

  // Promo code
  promoCodeCard: { borderRadius: 16, overflow: 'hidden' },
  promoCodeGrad: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', padding: 16,
  },
  promoCodeLeft: {
    flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1,
  },
  promoCodeLabel: { fontSize: 11, color: '#9E9E9E', marginBottom: 2 },
  promoCodeValue: { fontSize: 20, fontWeight: '800', letterSpacing: 1 },
  promoCodeCopyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
  },
  promoCodeCopyText: { fontSize: 13, fontWeight: '700' },

  // Order types
  orderTypesCard: {
    backgroundColor: '#FFFFFF', borderRadius: 18, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  orderTypeItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14, gap: 14,
    borderBottomWidth: 1, borderBottomColor: '#F5F5F5',
  },
  orderTypeItemUnavailable: { opacity: 0.5 },
  orderTypeIconBox: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  orderTypeEmoji: { fontSize: 20 },
  orderTypeLabel: { flex: 1, fontSize: 14, fontWeight: '600' },

  // Price breakdown
  priceBreakdownCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
    gap: 10,
  },
  priceBreakdownRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  priceBreakdownLabel: { fontSize: 14, color: '#616161' },
  priceBreakdownOld: {
    fontSize: 14, fontWeight: '600', color: '#BDBDBD',
    textDecorationLine: 'line-through',
  },
  priceBreakdownSaving: { fontSize: 14, fontWeight: '700', color: '#4CAF50' },
  priceBreakdownDivider: {
    height: 1.5, backgroundColor: '#F0F0F0', borderRadius: 1,
  },
  priceBreakdownTotalLabel: {
    fontSize: 17, fontWeight: '800', color: '#212121',
  },
  priceBreakdownTotalRight: {
    flexDirection: 'row', alignItems: 'baseline', gap: 4,
  },
  priceBreakdownCurrency: { fontSize: 13, fontWeight: '600', color: '#9E9E9E' },
  priceBreakdownTotal: { fontSize: 24, fontWeight: '800' },

  // Terms
  termsCard: {
    backgroundColor: '#FFFFFF', borderRadius: 16, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  termRow: {
    flexDirection: 'row', alignItems: 'flex-start',
    paddingHorizontal: 16, paddingVertical: 12, gap: 12,
  },
  termRowBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  termBullet: {
    width: 24, height: 24, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  termBulletText: { fontSize: 12, fontWeight: '800' },
  termText: { flex: 1, fontSize: 13, color: '#616161', lineHeight: 20 },

  // Validity
  validityCard: {
    flexDirection: 'row', backgroundColor: '#FFFFFF',
    borderRadius: 16, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  validityItem: { flex: 1, alignItems: 'center', gap: 4 },
  validityDivider: { width: 1, backgroundColor: '#F0F0F0', alignSelf: 'stretch' },
  validityLabel: { fontSize: 11, color: '#9E9E9E', marginTop: 2 },
  validityValue: { fontSize: 13, fontWeight: '700', color: '#212121' },

  // Add to cart
  addToCartWrapper: {
    position: 'absolute', bottom: 90, left: 0, right: 0,
    paddingHorizontal: 16, paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#F0F0F0',
    zIndex: 50,
  },
  addToCartBtn: {
    height: 58, borderRadius: 18,
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 16,
    shadowColor: '#FF7A3C', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3, shadowRadius: 14, elevation: 10,
  },
  addToCartLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0 },
  addToCartTextBlock: { flex: 1 },
  addToCartTitle: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  addToCartSub: { fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 1 },
  addToCartDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.3)' },
  addToCartRight: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  addToCartCurrency: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
  addToCartPrice: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  secureRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 5, marginTop: 8,
  },
  secureText: { fontSize: 11, color: '#9E9E9E' },
});
