import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Dimensions,
  StatusBar,
  Animated,
  Platform,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const STATUSBAR_HEIGHT =
  StatusBar.currentHeight || (Platform.OS === 'ios' ? 44 : 0);

// ─── Helpers ──────────────────────────────────────────────────────
const getGreeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { text: 'Good Morning', icon: '☀️' };
  if (h >= 12 && h < 17) return { text: 'Good Afternoon', icon: '🌤️' };
  if (h >= 17 && h < 21) return { text: 'Good Evening', icon: '🌆' };
  return { text: 'Good Night', icon: '🌙' };
};

const formatCardNumber = (value: string): string => {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  const groups = digits.match(/.{1,4}/g) || [];
  return groups.join(' ');
};

const formatExpiry = (value: string): string => {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
};

const getCardBrand = (number: string): { brand: string; colors: string[]; icon: string } => {
  const digits = number.replace(/\s/g, '');
  if (digits.startsWith('4')) {
    return { brand: 'VISA', colors: ['#1A1F71', '#1A1F71'], icon: 'V' };
  }
  if (digits.startsWith('5') || digits.startsWith('2')) {
    return { brand: 'MASTERCARD', colors: ['#EB001B', '#F79E1B'], icon: 'MC' };
  }
  if (digits.startsWith('3')) {
    return { brand: 'AMEX', colors: ['#007BC1', '#007BC1'], icon: 'AX' };
  }
  return { brand: 'CARD', colors: ['#1A2F4F', '#152640'], icon: '💳' };
};

// ─── Floating Circle ──────────────────────────────────────────────
const FloatingCircle = ({ size, style, delay }: { size: number; style: any; delay: number }) => {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 4000, delay, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 4000, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -18] });
  return (
    <Animated.View style={[{
      position: 'absolute', width: size, height: size,
      borderRadius: size / 2, backgroundColor: 'rgba(255,255,255,1)',
      transform: [{ translateY }],
    }, style]} />
  );
};

// ══════════════════════════════════════════════════════════════════
// CARD PREVIEW (Front & Back with flip)
// ══════════════════════════════════════════════════════════════════
const CardPreview = ({
  cardNumber,
  cardHolder,
  expiry,
  cvv,
  isFlipped,
  cardBrand,
}: {
  cardNumber: string;
  cardHolder: string;
  expiry: string;
  cvv: string;
  isFlipped: boolean;
  cardBrand: { brand: string; colors: string[]; icon: string };
}) => {
  const flipAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(flipAnim, {
      toValue: isFlipped ? 1 : 0,
      friction: 8, tension: 60, useNativeDriver: true,
    }).start();
  }, [isFlipped]);

  const frontRotate = flipAnim.interpolate({
    inputRange: [0, 1], outputRange: ['0deg', '180deg'],
  });
  const backRotate = flipAnim.interpolate({
    inputRange: [0, 1], outputRange: ['180deg', '360deg'],
  });
  const frontOpacity = flipAnim.interpolate({
    inputRange: [0.4, 0.5], outputRange: [1, 0],
  });
  const backOpacity = flipAnim.interpolate({
    inputRange: [0.4, 0.5], outputRange: [0, 1],
  });

  const displayNumber = cardNumber
    ? cardNumber.padEnd(19, ' ').replace(/(.{4})/g, '$1 ').trim()
    : '**** **** **** ****';

  const maskNumber = (num: string) => {
    const digits = num.replace(/\s/g, '');
    const masked = digits.padEnd(16, '*')
      .split('')
      .map((c, i) => (i < 12 ? (c === ' ' ? ' ' : '*') : c))
      .join('');
    return masked.match(/.{1,4}/g)?.join(' ') || '**** **** **** ****';
  };

  return (
    <View style={cardStyles.cardContainer}>
      {/* FRONT */}
      <Animated.View
        style={[
          cardStyles.cardFace,
          {
            transform: [{ perspective: 1200 }, { rotateY: frontRotate }],
            opacity: frontOpacity,
          },
        ]}
      >
        <LinearGradient
          colors={['#1A2F4F', '#0F1D30', '#0A1220']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={cardStyles.cardGrad}
        >
          {/* Background pattern */}
          <View style={cardStyles.cardBgCircle1} />
          <View style={cardStyles.cardBgCircle2} />
          <View style={cardStyles.cardBgCircle3} />

          {/* Top row: Logo + Brand */}
          <View style={cardStyles.cardTopRow}>
            <View style={cardStyles.cardLogoArea}>
              <View style={cardStyles.cardLogoInner}>
                <Text style={cardStyles.cardLogoText}>IE</Text>
              </View>
              <Text style={cardStyles.cardLogoSubText}>IsuruEats Pay</Text>
            </View>
            <View style={cardStyles.cardBrandArea}>
              <Text style={cardStyles.cardBrandText}>{cardBrand.brand}</Text>
            </View>
          </View>

          {/* Chip */}
          <View style={cardStyles.chipWrapper}>
            <LinearGradient
              colors={['#FFD700', '#FFA000', '#FFD700']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={cardStyles.chip}
            >
              <View style={cardStyles.chipLine} />
              <View style={cardStyles.chipLine} />
              <View style={cardStyles.chipLine} />
            </LinearGradient>
            <View style={cardStyles.contactlessBadge}>
              <Ionicons name="wifi" size={18} color="rgba(255,255,255,0.4)" />
            </View>
          </View>

          {/* Card number */}
          <Text style={cardStyles.cardNumberDisplay}>
            {maskNumber(cardNumber)}
          </Text>

          {/* Bottom row */}
          <View style={cardStyles.cardBottomRow}>
            <View>
              <Text style={cardStyles.cardLabel}>CARD HOLDER</Text>
              <Text style={cardStyles.cardHolderDisplay} numberOfLines={1}>
                {cardHolder || 'YOUR NAME'}
              </Text>
            </View>
            <View>
              <Text style={cardStyles.cardLabel}>EXPIRES</Text>
              <Text style={cardStyles.cardExpiryDisplay}>
                {expiry || 'MM/YY'}
              </Text>
            </View>
          </View>
        </LinearGradient>
      </Animated.View>

      {/* BACK */}
      <Animated.View
        style={[
          cardStyles.cardFace,
          cardStyles.cardBack,
          {
            transform: [{ perspective: 1200 }, { rotateY: backRotate }],
            opacity: backOpacity,
          },
        ]}
      >
        <LinearGradient
          colors={['#1A2F4F', '#0F1D30', '#0A1220']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={cardStyles.cardGrad}
        >
          <View style={cardStyles.cardBgCircle1} />
          <View style={cardStyles.cardBgCircle2} />

          {/* Magnetic strip */}
          <View style={cardStyles.magneticStrip} />

          {/* Signature + CVV */}
          <View style={cardStyles.signatureArea}>
            <View style={cardStyles.signatureStrip}>
              <Text style={cardStyles.signatureLabel}>Authorized Signature</Text>
              <View style={cardStyles.signatureLines}>
                {[...Array(8)].map((_, i) => (
                  <View key={i} style={cardStyles.signatureLine} />
                ))}
              </View>
            </View>
            <View style={cardStyles.cvvBox}>
              <Text style={cardStyles.cvvLabel}>CVV</Text>
              <Text style={cardStyles.cvvDisplay}>
                {cvv ? cvv.replace(/./g, '●') : '•••'}
              </Text>
            </View>
          </View>

          {/* Bottom text */}
          <Text style={cardStyles.cardBackText}>
            This card is property of IsuruEats Pay
          </Text>
          <Text style={cardStyles.cardBackSubText}>
            {cardBrand.brand} • **** **** **** {cardNumber.replace(/\s/g, '').slice(-4) || '****'}
          </Text>
        </LinearGradient>
      </Animated.View>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════
// HEADER
// ══════════════════════════════════════════════════════════════════
const CardHeader = ({
  customerName,
  total,
  onBack,
  headerAnim,
}: {
  customerName: string;
  total: number;
  onBack: () => void;
  headerAnim: Animated.Value;
}) => {
  const greeting = getGreeting();
  const initial = customerName.charAt(0).toUpperCase();
  const translateY = headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-80, 0] });

  return (
    <Animated.View style={[styles.headerWrapper, { opacity: headerAnim, transform: [{ translateY }] }]}>
      <LinearGradient
        colors={['#FF9347', '#FF7A3C', '#FF6B2B']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <FloatingCircle size={130} style={{ top: -40, right: -30, opacity: 0.1 }} delay={0} />
        <FloatingCircle size={70} style={{ top: 20, left: -18, opacity: 0.08 }} delay={1000} />
        <FloatingCircle size={45} style={{ bottom: 18, right: 65, opacity: 0.12 }} delay={600} />

        <View style={{ height: STATUSBAR_HEIGHT }} />

        {/* TOP ROW */}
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
              <Text style={styles.profileName} numberOfLines={1}>{customerName}</Text>
            </View>
          </View>

          <View style={styles.headerRight}>
            <View style={styles.secureChip}>
              <Ionicons name="shield-checkmark" size={13} color="rgba(255,255,255,0.9)" />
              <Text style={styles.secureChipText}>Secure</Text>
            </View>
            <View style={styles.lockBtn}>
              <View style={styles.lockBtnInner}>
                <Ionicons name="lock-closed" size={18} color="#FFFFFF" />
              </View>
            </View>
          </View>
        </View>

        {/* PAYMENT INFO ROW */}
        <View style={styles.paymentInfoRow}>
          <LinearGradient
            colors={['#2196F3', '#1976D2']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.cardPill}
          >
            <Ionicons name="card" size={13} color="#FFFFFF" />
            <Text style={styles.cardPillText}>Card Payment</Text>
          </LinearGradient>
          <View style={styles.orderTypeDivider} />
          <Text style={styles.paymentInfoHint}>Enter your card details below</Text>
          <View style={styles.amountChip}>
            <Text style={styles.amountChipText}>LKR {total.toLocaleString()}</Text>
          </View>
        </View>

        {/* SSL Badge bar */}
        <View style={styles.sslBar}>
          <Ionicons name="shield-checkmark" size={16} color="#4CAF50" />
          <Text style={styles.sslText}>256-bit SSL encrypted • PCI DSS Compliant</Text>
          <View style={styles.sslDot} />
          <Text style={styles.sslText}>Visa • Mastercard</Text>
        </View>

        <View style={{ height: 8 }} />
      </LinearGradient>
      <View style={styles.headerCurve} />
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// INPUT FIELD
// ══════════════════════════════════════════════════════════════════
const InputField = ({
  label,
  placeholder,
  value,
  onChangeText,
  keyboardType = 'default',
  maxLength,
  secureTextEntry,
  rightIcon,
  onFocus,
  onBlur,
  error,
  hint,
  autoCapitalize = 'none',
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (t: string) => void;
  keyboardType?: any;
  maxLength?: number;
  secureTextEntry?: boolean;
  rightIcon?: React.ReactNode;
  onFocus?: () => void;
  onBlur?: () => void;
  error?: string;
  hint?: string;
  autoCapitalize?: any;
}) => {
  const [focused, setFocused] = useState(false);
  const borderAnim = useRef(new Animated.Value(0)).current;

  const handleFocus = () => {
    setFocused(true);
    Animated.spring(borderAnim, { toValue: 1, friction: 8, useNativeDriver: false }).start();
    onFocus?.();
  };

  const handleBlur = () => {
    setFocused(false);
    Animated.spring(borderAnim, { toValue: 0, friction: 8, useNativeDriver: false }).start();
    onBlur?.();
  };

  const borderColor = borderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [error ? '#FF5252' : '#E8E8E8', error ? '#FF5252' : '#FF7A3C'],
  });

  return (
    <View style={inputStyles.wrapper}>
      <Text style={inputStyles.label}>{label}</Text>
      <Animated.View style={[inputStyles.inputContainer, { borderColor }]}>
        <TextInput
          style={inputStyles.input}
          placeholder={placeholder}
          placeholderTextColor="#BDBDBD"
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          maxLength={maxLength}
          secureTextEntry={secureTextEntry}
          onFocus={handleFocus}
          onBlur={handleBlur}
          autoCapitalize={autoCapitalize}
        />
        {rightIcon && <View style={inputStyles.rightIcon}>{rightIcon}</View>}
      </Animated.View>
      {error ? (
        <View style={inputStyles.errorRow}>
          <Ionicons name="alert-circle-outline" size={13} color="#FF5252" />
          <Text style={inputStyles.errorText}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={inputStyles.hintText}>{hint}</Text>
      ) : null}
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════
export default function CardDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const total = parseInt(params.total as string) || 2334;
  const customerName = 'Kasun Perera';

  // Card state
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [saveCard, setSaveCard] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  const headerAnim = useRef(new Animated.Value(0)).current;
  const contentAnim = useRef(new Animated.Value(0)).current;

  const cardBrand = getCardBrand(cardNumber);

  useEffect(() => {
    Animated.stagger(100, [
      Animated.spring(headerAnim, { toValue: 1, friction: 8, tension: 50, useNativeDriver: true }),
      Animated.timing(contentAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start();
  }, []);

  // Validate
  const validate = () => {
    const newErrors: Record<string, string> = {};
    const digits = cardNumber.replace(/\s/g, '');

    if (digits.length < 16) newErrors.cardNumber = 'Enter a valid 16-digit card number';
    if (!cardHolder.trim() || cardHolder.trim().length < 3) newErrors.cardHolder = 'Enter the name on your card';
    if (expiry.length < 5) newErrors.expiry = 'Enter a valid expiry date';
    else {
      const [month, year] = expiry.split('/');
      const now = new Date();
      const expDate = new Date(2000 + parseInt(year), parseInt(month) - 1);
      if (parseInt(month) > 12 || parseInt(month) < 1) newErrors.expiry = 'Invalid month';
      else if (expDate < now) newErrors.expiry = 'Card has expired';
    }
    if (cvv.length < 3) newErrors.cvv = 'Enter a valid CVV';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handlePay = async () => {
    if (!validate()) return;

    setProcessing(true);

    // Simulate payment processing
    await new Promise((r) => setTimeout(r, 2000));

    setProcessing(false);

    // Navigate to cart added/success screen
    router.push('/cart/added');
  };

  const handleCardNumberChange = (text: string) => {
    setCardNumber(formatCardNumber(text));
    if (errors.cardNumber) setErrors((e) => ({ ...e, cardNumber: '' }));
  };

  const handleExpiryChange = (text: string) => {
    setExpiry(formatExpiry(text));
    if (errors.expiry) setErrors((e) => ({ ...e, expiry: '' }));
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.screen}>
        <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

        {/* HEADER */}
        <CardHeader
          customerName={customerName}
          total={total}
          onBack={() => router.back()}
          headerAnim={headerAnim}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View style={{ opacity: contentAnim }}>

            {/* CARD PREVIEW */}
            <CardPreview
              cardNumber={cardNumber}
              cardHolder={cardHolder}
              expiry={expiry}
              cvv={cvv}
              isFlipped={isFlipped}
              cardBrand={cardBrand}
            />

            {/* Flip hint */}
            <View style={styles.flipHint}>
              <Ionicons name="refresh-outline" size={14} color="#9E9E9E" />
              <Text style={styles.flipHintText}>
                Card flips when you enter CVV
              </Text>
            </View>

            {/* CARD FORM */}
            <View style={styles.formSection}>
              <Text style={styles.formTitle}>Card Information</Text>

              {/* Card Number */}
              <InputField
                label="Card Number"
                placeholder="0000 0000 0000 0000"
                value={cardNumber}
                onChangeText={handleCardNumberChange}
                keyboardType="numeric"
                maxLength={19}
                error={errors.cardNumber}
                hint="Enter your 16-digit card number"
                rightIcon={
                  cardNumber.length > 0 ? (
                    <View style={styles.cardBrandIcon}>
                      <Text style={styles.cardBrandIconText}>{cardBrand.icon}</Text>
                    </View>
                  ) : (
                    <Ionicons name="card-outline" size={20} color="#BDBDBD" />
                  )
                }
              />

              {/* Card Holder */}
              <InputField
                label="Card Holder Name"
                placeholder="Name as on card"
                value={cardHolder}
                onChangeText={(t) => {
                  setCardHolder(t);
                  if (errors.cardHolder) setErrors((e) => ({ ...e, cardHolder: '' }));
                }}
                autoCapitalize="characters"
                error={errors.cardHolder}
                rightIcon={<Ionicons name="person-outline" size={20} color="#BDBDBD" />}
              />

              {/* Expiry + CVV row */}
              <View style={styles.rowFields}>
                {/* Expiry */}
                <View style={{ flex: 1 }}>
                  <InputField
                    label="Expiry Date"
                    placeholder="MM/YY"
                    value={expiry}
                    onChangeText={handleExpiryChange}
                    keyboardType="numeric"
                    maxLength={5}
                    error={errors.expiry}
                    rightIcon={<Ionicons name="calendar-outline" size={18} color="#BDBDBD" />}
                  />
                </View>

                <View style={{ width: 14 }} />

                {/* CVV */}
                <View style={{ flex: 1 }}>
                  <InputField
                    label="CVV"
                    placeholder="•••"
                    value={cvv}
                    onChangeText={(t) => {
                      setCvv(t.replace(/\D/g, '').slice(0, 4));
                      if (errors.cvv) setErrors((e) => ({ ...e, cvv: '' }));
                    }}
                    keyboardType="numeric"
                    maxLength={4}
                    secureTextEntry
                    onFocus={() => setIsFlipped(true)}
                    onBlur={() => setIsFlipped(false)}
                    error={errors.cvv}
                    rightIcon={
                      <TouchableOpacity
                        onPress={() => Alert.alert('CVV', 'The 3 or 4 digit security code on the back of your card')}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="help-circle-outline" size={20} color="#BDBDBD" />
                      </TouchableOpacity>
                    }
                  />
                </View>
              </View>

              {/* Save card toggle */}
              <TouchableOpacity
                style={styles.saveCardRow}
                onPress={() => setSaveCard(!saveCard)}
                activeOpacity={0.7}
              >
                <View style={[styles.saveCardCheck, saveCard && styles.saveCardCheckActive]}>
                  {saveCard && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                </View>
                <View style={styles.saveCardText}>
                  <Text style={styles.saveCardTitle}>Save card for future orders</Text>
                  <Text style={styles.saveCardDesc}>Your card is stored securely</Text>
                </View>
                <Ionicons name="shield-checkmark-outline" size={20} color="#4CAF50" />
              </TouchableOpacity>
            </View>

            {/* Accepted cards */}
            <View style={styles.acceptedCards}>
              <Text style={styles.acceptedCardsLabel}>Accepted Cards</Text>
              <View style={styles.acceptedCardsRow}>
                {[
                  { label: 'VISA', colors: ['#1A1F71', '#1A1F71'] },
                  { label: 'MC', colors: ['#EB001B', '#F79E1B'] },
                  { label: 'AMEX', colors: ['#007BC1', '#005f99'] },
                ].map((card) => (
                  <LinearGradient
                    key={card.label}
                    colors={card.colors as any}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                    style={styles.acceptedCardChip}
                  >
                    <Text style={styles.acceptedCardText}>{card.label}</Text>
                  </LinearGradient>
                ))}
              </View>
            </View>

            {/* Security badges */}
            <View style={styles.securityBadges}>
              {[
                { icon: 'shield-checkmark', text: '256-bit Encryption', color: '#4CAF50' },
                { icon: 'lock-closed', text: 'PCI DSS Secure', color: '#2196F3' },
                { icon: 'eye-off', text: 'Data Protected', color: '#9C27B0' },
              ].map((badge) => (
                <View key={badge.text} style={styles.securityBadge}>
                  <Ionicons name={badge.icon as any} size={14} color={badge.color} />
                  <Text style={styles.securityBadgeText}>{badge.text}</Text>
                </View>
              ))}
            </View>

            <View style={{ height: 140 }} />
          </Animated.View>
        </ScrollView>

        {/* PAY BUTTON */}
        <View style={styles.payButtonWrapper}>
          <TouchableOpacity
            onPress={handlePay}
            activeOpacity={0.9}
            disabled={processing}
          >
            <LinearGradient
              colors={processing ? ['#BDBDBD', '#9E9E9E'] : ['#FF9347', '#FF7A3C']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={styles.payButton}
            >
              <View style={styles.payButtonLeft}>
                <View style={styles.payButtonIconCircle}>
                  {processing ? (
                    <Ionicons name="hourglass-outline" size={18} color="#FF7A3C" />
                  ) : (
                    <Ionicons name="card" size={18} color="#FF7A3C" />
                  )}
                </View>
                <Text style={styles.payButtonLabel}>
                  {processing ? 'Processing Payment...' : 'Confirm & Pay'}
                </Text>
              </View>
              {!processing && (
                <>
                  <View style={styles.payButtonDivider} />
                  <View style={styles.payButtonRight}>
                    <Text style={styles.payButtonCurrency}>LKR</Text>
                    <Text style={styles.payButtonAmount}>{total.toLocaleString()}</Text>
                  </View>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <View style={styles.paySecureRow}>
            <Ionicons name="shield-checkmark" size={13} color="#9E9E9E" />
            <Text style={styles.paySecureText}>
              Your payment is secure & encrypted
            </Text>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// ─── Card Preview Styles ──────────────────────────────────────────
const cardStyles = StyleSheet.create({
  cardContainer: {
    width: SCREEN_WIDTH - 40,
    height: 200,
    alignSelf: 'center',
    marginVertical: 20,
  },
  cardFace: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    backfaceVisibility: 'hidden',
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 16,
  },
  cardBack: {
    // positioned on top
  },
  cardGrad: {
    flex: 1,
    padding: 22,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  cardBgCircle1: {
    position: 'absolute',
    width: 200, height: 200, borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.04)',
    top: -60, right: -60,
  },
  cardBgCircle2: {
    position: 'absolute',
    width: 150, height: 150, borderRadius: 75,
    backgroundColor: 'rgba(255,255,255,0.03)',
    bottom: -40, left: -40,
  },
  cardBgCircle3: {
    position: 'absolute',
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(255,122,60,0.08)',
    top: 40, left: 80,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardLogoArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardLogoInner: {
    width: 32, height: 32, borderRadius: 8,
    backgroundColor: '#FF7A3C',
    alignItems: 'center', justifyContent: 'center',
  },
  cardLogoText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  cardLogoSubText: { fontSize: 10, color: 'rgba(255,255,255,0.6)', fontWeight: '500' },
  cardBrandArea: {
    paddingHorizontal: 10, paddingVertical: 5,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 8,
  },
  cardBrandText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF', letterSpacing: 1 },
  chipWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: -4,
  },
  chip: {
    width: 44, height: 32, borderRadius: 6,
    justifyContent: 'space-evenly',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  chipLine: {
    height: 1.5,
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 1,
  },
  contactlessBadge: {
    transform: [{ rotate: '90deg' }],
    opacity: 0.4,
  },
  cardNumberDisplay: {
    fontSize: 17,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 2,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  cardLabel: {
    fontSize: 8,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.5)',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  cardHolderDisplay: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    maxWidth: 180,
  },
  cardExpiryDisplay: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 1,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  magneticStrip: {
    height: 40,
    backgroundColor: 'rgba(0,0,0,0.6)',
    marginHorizontal: -22,
    marginTop: 10,
  },
  signatureArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  signatureStrip: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 4,
    padding: 8,
    height: 50,
    justifyContent: 'space-between',
  },
  signatureLabel: { fontSize: 8, color: '#9E9E9E', letterSpacing: 0.3 },
  signatureLines: { gap: 3 },
  signatureLine: { height: 1, backgroundColor: '#E0E0E0', borderRadius: 1 },
  cvvBox: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
    minWidth: 60,
    height: 50,
    justifyContent: 'center',
  },
  cvvLabel: { fontSize: 9, fontWeight: '700', color: 'rgba(255,255,255,0.7)', letterSpacing: 1 },
  cvvDisplay: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', marginTop: 4, letterSpacing: 3 },
  cardBackText: { fontSize: 9, color: 'rgba(255,255,255,0.4)', textAlign: 'center', marginTop: 12 },
  cardBackSubText: { fontSize: 10, color: 'rgba(255,255,255,0.3)', textAlign: 'center', marginTop: 3 },
});

// ─── Input Styles ─────────────────────────────────────────────────
const inputStyles = StyleSheet.create({
  wrapper: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '700', color: '#424242', marginBottom: 8 },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    height: 54,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#212121',
    height: '100%',
  },
  rightIcon: { paddingLeft: 10 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
  errorText: { fontSize: 12, color: '#FF5252', fontWeight: '500' },
  hintText: { fontSize: 11, color: '#BDBDBD', marginTop: 5 },
});

// ─── Main Screen Styles ───────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F6FA' },
  headerWrapper: { zIndex: 10 },
  headerGradient: { paddingHorizontal: 20, paddingBottom: 20, overflow: 'hidden' },
  headerCurve: {
    position: 'absolute', bottom: -1, left: 0, right: 0,
    height: 20, backgroundColor: '#F5F6FA',
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
  },
  headerTopRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginTop: 12, marginBottom: 14,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  backBtn: { width: 40, height: 40, borderRadius: 12, overflow: 'hidden' },
  backBtnInner: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 12,
  },
  profileAvatar: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.4)',
  },
  profileInitial: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  profileNameArea: { flex: 1 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginBottom: 1 },
  greetingIcon: { fontSize: 11 },
  greetingText: { fontSize: 11, color: 'rgba(255,255,255,0.85)' },
  profileName: { fontSize: 15, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  headerRight: { alignItems: 'flex-end', gap: 8 },
  secureChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
  },
  secureChipText: { fontSize: 12, fontWeight: '600', color: '#FFFFFF' },
  lockBtn: { width: 38, height: 38, borderRadius: 11, overflow: 'hidden' },
  lockBtnInner: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 11,
  },
  paymentInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  cardPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12,
  },
  cardPillText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  orderTypeDivider: { width: 1, height: 12, backgroundColor: 'rgba(255,255,255,0.3)' },
  paymentInfoHint: { fontSize: 11, color: 'rgba(255,255,255,0.75)', flex: 1 },
  amountChip: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10,
  },
  amountChipText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  sslBar: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(0,0,0,0.15)',
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 10,
  },
  sslText: { fontSize: 11, color: 'rgba(255,255,255,0.75)', fontWeight: '500' },
  sslDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.4)' },
  scroll: { flex: 1, marginTop: -8 },
  scrollContent: { paddingTop: 4, paddingHorizontal: 20 },
  flipHint: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 6, marginBottom: 24,
  },
  flipHintText: { fontSize: 12, color: '#9E9E9E' },
  formSection: {
    backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20,
    marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06, shadowRadius: 10, elevation: 3,
  },
  formTitle: { fontSize: 16, fontWeight: '700', color: '#212121', marginBottom: 20, letterSpacing: -0.2 },
  rowFields: { flexDirection: 'row' },
  cardBrandIcon: {
    paddingHorizontal: 8, paddingVertical: 4,
    backgroundColor: '#F0F0F0', borderRadius: 6,
  },
  cardBrandIconText: { fontSize: 11, fontWeight: '800', color: '#424242' },
  saveCardRow: {
    flexDirection: 'row', alignItems: 'center',
    gap: 12, paddingTop: 16,
    borderTopWidth: 1, borderTopColor: '#F5F5F5',
    marginTop: 8,
  },
  saveCardCheck: {
    width: 24, height: 24, borderRadius: 7,
    borderWidth: 2, borderColor: '#E0E0E0',
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  saveCardCheckActive: {
    backgroundColor: '#FF7A3C', borderColor: '#FF7A3C',
  },
  saveCardText: { flex: 1 },
  saveCardTitle: { fontSize: 14, fontWeight: '600', color: '#212121' },
  saveCardDesc: { fontSize: 11, color: '#9E9E9E', marginTop: 2 },
  acceptedCards: {
    flexDirection: 'row', alignItems: 'center',
    gap: 12, marginBottom: 16,
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 6, elevation: 2,
  },
  acceptedCardsLabel: { fontSize: 13, color: '#9E9E9E', fontWeight: '500' },
  acceptedCardsRow: { flexDirection: 'row', gap: 8 },
  acceptedCardChip: {
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 8, alignItems: 'center', justifyContent: 'center',
  },
  acceptedCardText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.5 },
  securityBadges: {
    flexDirection: 'row', gap: 8, marginBottom: 20, flexWrap: 'wrap',
  },
  securityBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: '#FFFFFF', paddingHorizontal: 10, paddingVertical: 7,
    borderRadius: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  securityBadgeText: { fontSize: 11, fontWeight: '600', color: '#424242' },
  payButtonWrapper: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: 20, paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#F0F0F0',
  },
  payButton: {
    height: 58, borderRadius: 18,
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 16,
    shadowColor: '#FF7A3C', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3, shadowRadius: 14, elevation: 10,
  },
  payButtonLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  payButtonIconCircle: {
    width: 38, height: 38, borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center', justifyContent: 'center',
  },
  payButtonLabel: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  payButtonDivider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.3)' },
  payButtonRight: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  payButtonCurrency: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
  payButtonAmount: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  paySecureRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 5, marginTop: 8,
  },
  paySecureText: { fontSize: 11, color: '#9E9E9E' },
});
