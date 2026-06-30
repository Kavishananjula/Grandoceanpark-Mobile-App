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
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useRouter } from 'expo-router';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// ─── Types ───────────────────────────────────────────────────────
interface ServiceOption {
  id: 'delivery' | 'takeaway' | 'dinein';
  icon: string;
  emoji: string;
  title: string;
  subtitle: string;
  description: string;
  time: string;
  timeIcon: keyof typeof Ionicons.glyphMap;
  gradient: string[];
  glowColor: string;
  badge?: string;
}

interface ServiceSelectScreenProps {
  customerName?: string;
  restaurantName?: string;
  onSelect?: (service: 'delivery' | 'takeaway' | 'dinein') => void;
  onBack?: () => void;
}

// ─── Data ────────────────────────────────────────────────────────
const SERVICES: ServiceOption[] = [
  {
    id: 'delivery',
    icon: 'bicycle',
    emoji: '🛵',
    title: 'Delivery',
    subtitle: 'Hot & Fresh',
    description: 'Get your favorite Hut pizzas delivered right to your doorstep',
    time: '30 - 40 mins',
    timeIcon: 'time-outline',
    gradient: ['#EE1C25', '#C4121A', '#A00F15'],
    glowColor: 'rgba(238,28,37,0.4)',
    badge: 'Fast',
  },
  {
    id: 'takeaway',
    icon: 'bag-handle',
    emoji: '🥡',
    title: 'Takeaway',
    subtitle: 'Track Your Hub',
    description: 'Order ahead and skip the line at your nearest Pizza Hut',
    time: '15 - 20 mins',
    timeIcon: 'time-outline',
    gradient: ['#141414', '#2A2A2A', '#000000'],
    glowColor: 'rgba(0,0,0,0.4)',
  },
  {
    id: 'dinein',
    icon: 'restaurant',
    emoji: '🍽️',
    title: 'Dine In',
    subtitle: 'Hut Experience',
    description: 'Scan your table and enjoy the premium dine-in experience',
    time: 'Instant',
    timeIcon: 'flash-outline',
    gradient: ['#EE1C25', '#141414'],
    glowColor: 'rgba(238,28,37,0.3)',
    badge: 'VIP',
  },
];

// ─── Floating Circle Component ───
const FloatingCircle = ({
  size,
  top,
  left,
  right,
  bottom,
  opacity,
  delay,
  duration,
}: {
  size: number;
  top?: number | string;
  left?: number | string;
  right?: number | string;
  bottom?: number | string;
  opacity: number;
  delay: number;
  duration: number;
}) => {
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration,
          delay,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const translateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -20],
  });

  return (
    <Animated.View
      style={[
        styles.floatingCircle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          top: top as any,
          left: left as any,
          right: right as any,
          bottom: bottom as any,
          opacity,
          transform: [{ translateY }],
        },
      ]}
    />
  );
};

import { useCart } from '../context/CartContext';
import { customerDisplayName } from '../constants/headerDisplay';

// ─── Header Component ─────────────────────────────────────────────
const ServiceHeader = ({
  customerName,
  restaurantName,
  onBack,
  headerAnim,
}: {
  customerName: string;
  restaurantName: string;
  onBack: () => void;
  headerAnim: Animated.Value;
}) => {
  const translateY = headerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, 0],
  });
  const opacity = headerAnim;
  const titleName = customerDisplayName(customerName);

  return (
    <Animated.View style={[styles.headerWrapper, { opacity, transform: [{ translateY }] }]}>
      <LinearGradient
        colors={['#EE1C25', '#C4121A']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <View style={{ height: Platform.OS === 'ios' ? 44 : 20 }} />

        {/* Top Row: Back Button */}
        <View style={styles.headerTopRow}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBack}
            activeOpacity={0.8}
          >
            <BlurView intensity={20} tint="light" style={styles.backButtonBlur}>
              <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
            </BlurView>
          </TouchableOpacity>

          <View style={{ flex: 1 }} />
        </View>

        <View style={styles.headerContent}>
          <View style={styles.greetingRow}>
            <Text style={styles.greetingEmoji}>👋</Text>
            <Text style={styles.greetingText}>Hello, {titleName}!</Text>
          </View>
          <Text style={styles.headerRestaurantSub} numberOfLines={2}>
            {restaurantName}
          </Text>

          <Text style={styles.questionText}>
            How would you like to order?
          </Text>
        </View>
      </LinearGradient>

      <View style={styles.headerBottomCurve} />
    </Animated.View>
  );
};


// ─── Service Card Component ───
const ServiceCard = ({
  service,
  isSelected,
  onSelect,
  index,
  entranceAnim,
}: {
  service: ServiceOption;
  isSelected: boolean;
  onSelect: () => void;
  index: number;
  entranceAnim: Animated.Value;
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const checkAnim = useRef(new Animated.Value(0)).current;
  const iconAnim = useRef(new Animated.Value(1)).current;

  const cardTranslateY = entranceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [80, 0],
  });
  const cardOpacity = entranceAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  useEffect(() => {
    if (isSelected) {
      Animated.spring(checkAnim, {
        toValue: 1,
        friction: 6,
        tension: 100,
        useNativeDriver: true,
      }).start();

      Animated.sequence([
        Animated.timing(iconAnim, {
          toValue: 1.2,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.spring(iconAnim, {
          toValue: 1,
          friction: 5,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.timing(checkAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [isSelected]);

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.97,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        useNativeDriver: true,
      }),
    ]).start();
    onSelect();
  };

  const checkScale = checkAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 1.2, 1],
  });

  return (
    <Animated.View
      style={[
        styles.cardWrapper,
        {
          opacity: cardOpacity,
          transform: [
            { translateY: cardTranslateY },
            { scale: scaleAnim },
          ],
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.95}
        onPress={handlePress}
        style={[styles.card, isSelected && styles.cardSelected]}
      >
        {isSelected && (
          <View
            style={[
              styles.cardGlow,
              { shadowColor: service.glowColor },
            ]}
          />
        )}

        <Animated.View
          style={[
            styles.checkBadge,
            {
              transform: [{ scale: checkScale }],
              opacity: checkAnim,
            },
          ]}
        >
          <LinearGradient
            colors={service.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.checkBadgeGradient}
          >
            <Ionicons name="checkmark" size={16} color="#FFFFFF" />
          </LinearGradient>
        </Animated.View>

        {service.badge && (
          <View style={styles.optionalBadge}>
            <LinearGradient
              colors={
                service.badge === 'Popular'
                  ? ['#FF6B6B', '#FF4444']
                  : ['#11998e', '#38ef7d']
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.optionalBadgeGradient}
            >
              <Text style={styles.optionalBadgeText}>{service.badge}</Text>
            </LinearGradient>
          </View>
        )}

        <View style={styles.cardContent}>
          <Animated.View
            style={[
              styles.iconContainer,
              isSelected && styles.iconContainerSelected,
              { transform: [{ scale: iconAnim }] },
            ]}
          >
            {isSelected ? (
              <LinearGradient
                colors={service.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.iconGradient}
              >
                <Text style={styles.iconEmoji}>{service.emoji}</Text>
              </LinearGradient>
            ) : (
              <View style={styles.iconDefault}>
                <Text style={styles.iconEmoji}>{service.emoji}</Text>
              </View>
            )}
          </Animated.View>

          <View style={styles.cardTextContainer}>
            <View style={styles.titleRow}>
              <Text
                style={[
                  styles.cardTitle,
                  isSelected && styles.cardTitleSelected,
                ]}
              >
                {service.title}
              </Text>
            </View>
            <Text style={styles.cardSubtitle}>{service.subtitle}</Text>
            <Text style={styles.cardDescription} numberOfLines={2}>
              {service.description}
            </Text>
            <View
              style={[
                styles.timeBadge,
                isSelected && styles.timeBadgeSelected,
              ]}
            >
              <Ionicons
                name={service.timeIcon}
                size={13}
                color={isSelected ? service.gradient[0] : '#9E9E9E'}
              />
              <Text
                style={[
                  styles.timeText,
                  isSelected && { color: service.gradient[0] },
                ]}
              >
                {service.time}
              </Text>
            </View>
          </View>
        </View>

        {isSelected && (
          <LinearGradient
            colors={[...service.gradient, 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.selectedBottomLine}
          />
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

// ─── Continue Button ───
const ContinueButton = ({
  selected,
  onPress,
  buttonAnim,
}: {
  selected: ServiceOption | null;
  onPress: () => void;
  buttonAnim: Animated.Value;
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const translateY = buttonAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [100, 0],
  });

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.96,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        useNativeDriver: true,
      }),
    ]).start(() => onPress());
  };

  return (
    <Animated.View
      style={[
        styles.continueButtonWrapper,
        { transform: [{ translateY }, { scale: scaleAnim }] },
      ]}
    >
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.9}
        disabled={!selected}
      >
        <LinearGradient
          colors={
            selected
              ? selected.gradient
              : ['#BDBDBD', '#9E9E9E']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.continueButton}
        >
          <View style={styles.continueLeft}>
            {selected ? (
              <>
                <Text style={styles.continueEmoji}>{selected.emoji}</Text>
                <View>
                  <Text style={styles.continueServiceName}>{selected.title}</Text>
                  <Text style={styles.continueServiceTime}>{selected.time}</Text>
                </View>
              </>
            ) : (
              <Text style={styles.continueSelectText}>Select a service</Text>
            )}
          </View>

          <View style={styles.continueRight}>
            <Text style={styles.continueText}>Continue</Text>
            <View style={styles.continueArrow}>
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
            </View>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
};

// ─── MAIN SCREEN ──────────────────────────────────────────────────
export default function ServiceSelectScreen({ 
  customerName: propCustomerName, 
  restaurantName: propRestaurantName,
  onSelect,
  onBack 
}: ServiceSelectScreenProps) {
  const router = useRouter();
  const { customerName: ctxCustomerName, restaurantName: ctxRestaurantName } = useCart();
  
  const customerName = propCustomerName || ctxCustomerName || 'User';
  const restaurantName = propRestaurantName || ctxRestaurantName || 'Restaurant';
  const [selectedService, setSelectedService] = useState<ServiceOption | null>(null);

  // Animation values
  const headerAnim = useRef(new Animated.Value(0)).current;
  const cardAnims = useRef(SERVICES.map(() => new Animated.Value(0))).current;
  const buttonAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(150, [
      Animated.spring(headerAnim, {
        toValue: 1,
        friction: 8,
        tension: 60,
        useNativeDriver: true,
      }),
      ...cardAnims.map((anim) =>
        Animated.spring(anim, {
          toValue: 1,
          friction: 8,
          tension: 60,
          useNativeDriver: true,
        })
      ),
      Animated.spring(buttonAnim, {
        toValue: 1,
        friction: 8,
        tension: 60,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleSelectService = (service: ServiceOption) => {
    setSelectedService(service);
  };

  const handleContinue = () => {
    if (!selectedService) return;

    if (onSelect) {
      onSelect(selectedService.id);
    } else {
      if (selectedService.id === 'dinein') {
        router.push('/dinein/scan');
      } else {
        router.push('/');
      }
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      {/* ── HEADER ── */}
      <ServiceHeader
        customerName={customerName}
        restaurantName={restaurantName}
        onBack={onBack || (() => router.back())}
        headerAnim={headerAnim}
      />

      {/* ── SCROLLABLE CONTENT ── */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={true}
      >
        <View style={styles.sectionLabel}>
          <View style={styles.sectionLabelLine} />
          <Text style={styles.sectionLabelText}>Choose Service</Text>
          <View style={styles.sectionLabelLine} />
        </View>

        {SERVICES.map((service, index) => (
          <ServiceCard
            key={service.id}
            service={service}
            isSelected={selectedService?.id === service.id}
            onSelect={() => handleSelectService(service)}
            index={index}
            entranceAnim={cardAnims[index]}
          />
        ))}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* ── CONTINUE BUTTON ── */}
      <ContinueButton
        selected={selectedService}
        onPress={handleContinue}
        buttonAnim={buttonAnim}
      />
    </View>
  );
}

// ─── STYLES ──────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },

  headerWrapper: {
    zIndex: 10,
  },

  headerGradient: {
    paddingHorizontal: 20,
    paddingBottom: 15,
    overflow: 'hidden',
  },

  headerBottomCurve: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
    height: 32,
    backgroundColor: '#F8F9FA',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },

  floatingCircle: {
    position: 'absolute',
    backgroundColor: 'rgba(255,255,255,1)',
  },

  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 8,
  },

  headerLogo: {
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },

  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },

  backButtonBlur: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },

  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  stepDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },

  stepDotActive: {
    backgroundColor: '#FFFFFF',
    width: 12,
    height: 12,
    borderRadius: 6,
  },

  stepLine: {
    width: 24,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 1,
  },

  headerContent: {
    paddingBottom: 8,
  },

  headerRestaurantSub: {
    fontFamily: 'Inter_500Medium',
    fontSize: 13,
    color: 'rgba(255,255,255,0.88)',
    marginBottom: 12,
    marginTop: 4,
    maxWidth: '92%' as const,
  },

  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },

  greetingEmoji: {
    fontSize: 22,
  },

  greetingText: {
    fontFamily: 'Nunito_400Regular',
    fontSize: 16,
    color: 'rgba(255,255,255,0.9)',
  },

  customerName: {
    fontFamily: 'Inter_800ExtraBold',
    fontSize: 26,
    color: '#FFFFFF',
    letterSpacing: -0.5,
    marginBottom: 6,
    textShadowColor: 'rgba(0,0,0,0.1)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },

  questionText: {
    fontFamily: 'Nunito_400Regular',
    fontSize: 17,
    color: 'rgba(255,255,255,0.85)',
    lineHeight: 24,
  },

  waveDots: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 12,
    justifyContent: 'center',
  },

  waveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },

  scrollView: {
    flex: 1,
    marginTop: -16,
  },

  scrollContent: {
    paddingTop: 24,
    paddingHorizontal: 20,
  },

  sectionLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },

  sectionLabelLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E0E0E0',
  },

  sectionLabelText: {
    fontFamily: 'Nunito_600SemiBold',
    fontSize: 13,
    color: '#9E9E9E',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },

  cardWrapper: {
    marginBottom: 16,
  },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#F0F0F0',
    overflow: 'hidden',
    padding: 20,

    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
  },

  cardSelected: {
    borderColor: 'transparent',
    backgroundColor: '#FFFFFF',

    shadowColor: '#FF7A3C',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },

  cardGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 24,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
  },

  checkBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    overflow: 'hidden',
    zIndex: 10,
  },

  checkBadgeGradient: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  optionalBadge: {
    position: 'absolute',
    top: -1,
    left: 20,
    borderRadius: 8,
    overflow: 'hidden',
  },

  optionalBadgeGradient: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },

  optionalBadgeText: {
    fontFamily: 'Nunito_700Bold',
    fontSize: 10,
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 8,
  },

  iconContainer: {
    width: 72,
    height: 72,
    borderRadius: 22,
    overflow: 'hidden',
  },

  iconContainerSelected: {
    shadowColor: '#FF7A3C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },

  iconDefault: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },

  iconGradient: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  iconEmoji: {
    fontSize: 36,
  },

  cardTextContainer: {
    flex: 1,
    gap: 2,
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  cardTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 20,
    color: '#424242',
  },

  cardTitleSelected: {
    color: '#212121',
  },

  cardSubtitle: {
    fontFamily: 'Nunito_600SemiBold',
    fontSize: 13,
    color: '#9E9E9E',
    marginBottom: 4,
  },

  cardDescription: {
    fontFamily: 'Nunito_400Regular',
    fontSize: 13,
    color: '#757575',
    lineHeight: 18,
  },

  timeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: '#F5F5F5',
    alignSelf: 'flex-start',
  },

  timeBadgeSelected: {
    backgroundColor: '#FFF5F0',
  },

  timeText: {
    fontFamily: 'Nunito_600SemiBold',
    fontSize: 12,
    color: '#9E9E9E',
  },

  selectedBottomLine: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },

  continueButtonWrapper: {
    position: 'absolute',
    bottom: 24,
    left: 20,
    right: 20,

    shadowColor: '#FF7A3C',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 12,
  },

  continueButton: {
    height: 64,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },

  continueLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  continueEmoji: {
    fontSize: 28,
  },

  continueServiceName: {
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
    color: '#FFFFFF',
  },

  continueServiceTime: {
    fontFamily: 'Nunito_400Regular',
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 1,
  },

  continueSelectText: {
    fontFamily: 'Nunito_400Regular',
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
  },

  continueRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  continueText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
    color: '#FFFFFF',
  },

  continueArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
