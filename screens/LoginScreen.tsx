// screens/LoginScreen.tsx

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef, useState } from "react";
import {
    Animated,
    Dimensions,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

// ─── Types ────────────────────────────────────────────────────────
interface LoginScreenProps {
  onLogin: (phone: string) => void;
  onGoToRegister: () => void;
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
      ]),
    ).start();
  }, []);

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -18],
  });

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: "rgba(255,255,255,1)",
          transform: [{ translateY }],
        },
        style,
      ]}
    />
  );
};

// ─── Theme Configs ────────────────────────────────────────────────
const THEME = {
  gradient: ["#3B2514", "#5A371F", "#D4AF37"] as const,
  focusColor: "#66B2A6",
  btnGradient: ["#5A371F", "#3B2514", "#2A1A0E"] as const,
  btnShadow: "#1A120B",
  linkColor: "#66B2A6",
};

// ══════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════
export default function LoginScreen({
  onLogin,
  onGoToRegister,
}: LoginScreenProps) {
  const insets = useSafeAreaInsets();
  const theme = THEME; // Using the new brown theme

  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [loading, setLoading] = useState(false);
  const [phoneFocused, setPhoneFocused] = useState(false);

  // Animations
  const headerAnim = useRef(new Animated.Value(0)).current;
  const contentAnim = useRef(new Animated.Value(0)).current;
  const btnScaleAnim = useRef(new Animated.Value(1)).current;
  const phoneBorderAnim = useRef(new Animated.Value(0)).current;
  const field1Anim = useRef(new Animated.Value(0)).current;
  const field2Anim = useRef(new Animated.Value(0)).current;
  const field3Anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    StatusBar.setBarStyle("light-content");

    Animated.stagger(100, [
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
      Animated.spring(field1Anim, {
        toValue: 1,
        friction: 8,
        tension: 60,
        delay: 200,
        useNativeDriver: true,
      }),
      Animated.spring(field2Anim, {
        toValue: 1,
        friction: 8,
        tension: 60,
        delay: 320,
        useNativeDriver: true,
      }),
      Animated.spring(field3Anim, {
        toValue: 1,
        friction: 8,
        tension: 60,
        delay: 440,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handlePhoneFocus = () => {
    setPhoneFocused(true);
    Animated.spring(phoneBorderAnim, {
      toValue: 1,
      friction: 8,
      useNativeDriver: false,
    }).start();
  };

  const handlePhoneBlur = () => {
    setPhoneFocused(false);
    Animated.spring(phoneBorderAnim, {
      toValue: 0,
      friction: 8,
      useNativeDriver: false,
    }).start();
  };

  const phoneBorderColor = phoneBorderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [phoneError ? "#FF5252" : "#E8E8E8", theme.focusColor],
  });

  const phoneBgColor = phoneBorderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["#F5F6FA", "#FFFFFF"],
  });

  const validate = (): boolean => {
    const digits = phone.replace(/\D/g, "");
    if (!phone.trim() || digits.length < 9) {
      setPhoneError("Enter a valid phone number");
      // Shake animation
      Animated.sequence([
        Animated.timing(phoneBorderAnim, {
          toValue: 1.5,
          duration: 50,
          useNativeDriver: false,
        }),
        Animated.timing(phoneBorderAnim, {
          toValue: 0.5,
          duration: 50,
          useNativeDriver: false,
        }),
        Animated.timing(phoneBorderAnim, {
          toValue: 1.5,
          duration: 50,
          useNativeDriver: false,
        }),
        Animated.timing(phoneBorderAnim, {
          toValue: 0,
          duration: 50,
          useNativeDriver: false,
        }),
      ]).start();
      return false;
    }
    setPhoneError("");
    return true;
  };

  const handleLogin = async () => {
    if (!validate()) return;

    // Button press animation
    Animated.sequence([
      Animated.timing(btnScaleAnim, {
        toValue: 0.96,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.spring(btnScaleAnim, {
        toValue: 1,
        friction: 5,
        useNativeDriver: true,
      }),
    ]).start();

    setLoading(true);
    try {
      await onLogin(phone);
    } finally {
      setLoading(false);
    }
  };

  const headerTranslateY = headerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, 0],
  });

  const field1TranslateY = field1Anim.interpolate({
    inputRange: [0, 1],
    outputRange: [30, 0],
  });

  const field2TranslateY = field2Anim.interpolate({
    inputRange: [0, 1],
    outputRange: [30, 0],
  });

  const field3TranslateY = field3Anim.interpolate({
    inputRange: [0, 1],
    outputRange: [30, 0],
  });

  return (
    <View style={styles.container}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle="light-content"
      />

      {/* ── HEADER ── */}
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
          colors={theme.gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.header, { paddingTop: insets.top + 20 }]}
        >
          {/* Floating circles */}
          <FloatingCircle
            size={180}
            style={{ top: -60, right: -50, opacity: 0.1 }}
            delay={0}
          />
          <FloatingCircle
            size={100}
            style={{ top: 40, left: -30, opacity: 0.08 }}
            delay={1200}
          />
          <FloatingCircle
            size={60}
            style={{ bottom: 20, right: 80, opacity: 0.12 }}
            delay={600}
          />
          <FloatingCircle
            size={40}
            style={{ top: 30, right: 140, opacity: 0.07 }}
            delay={1800}
          />

          {/* Logo */}
          <View
            style={[
              styles.logoWrapper,
              {
                borderRadius: 15,
                padding: 2,
                backgroundColor: "rgba(59, 37, 20, 0.2)",
              },
            ]}
          >
            <Image
              source={require("../assets/images/logorest.png")}
              style={{ width: 140, height: 140 }}
              resizeMode="contain"
            />
          </View>

          {/* Title */}
          <Text style={styles.headerTitle}>Welcome Back! 👋</Text>
          <Text style={styles.headerSub}>Sign in to enjoy amazing food</Text>

          {/* Info pills */}
          <View style={styles.infoPillsRow}>
            {[
              { icon: "lock-closed", text: "Secure Login" },
              { icon: "flash", text: "Quick OTP" },
              { icon: "pizza", text: "Order Now" },
            ].map((item, i) => (
              <View key={i} style={styles.infoPill}>
                <Ionicons name={item.icon as any} size={14} color="#D4AF37" />
                <Text style={styles.infoPillText}>{item.text}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        {/* Bottom curve */}
        <View style={styles.headerCurve} />
      </Animated.View>

      {/* ── FORM ── */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <Animated.View style={[{ flex: 1 }, { opacity: contentAnim }]}>
          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={[
              styles.formContent,
              { paddingBottom: insets.bottom + 40 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            {/* Form Card */}
            <View style={styles.formCard}>
              {/* Welcome text */}
              <Animated.View
                style={[
                  styles.welcomeRow,
                  {
                    opacity: field1Anim,
                    transform: [{ translateY: field1TranslateY }],
                  },
                ]}
              >
                <View style={styles.welcomeIconBox}>
                  <Text style={styles.welcomeIcon}>📱</Text>
                </View>
                <View>
                  <Text style={styles.welcomeTitle}>Enter Your Phone</Text>
                  <Text style={styles.welcomeSub}>
                    We'll send you a verification code
                  </Text>
                </View>
              </Animated.View>

              {/* Phone Input */}
              <Animated.View
                style={[
                  styles.inputGroup,
                  {
                    opacity: field1Anim,
                    transform: [{ translateY: field1TranslateY }],
                  },
                ]}
              >
                <Text style={styles.label}>Phone Number</Text>
                <Animated.View
                  style={[
                    styles.inputWrapper,
                    {
                      borderColor: phoneBorderColor,
                      backgroundColor: phoneBgColor,
                    },
                  ]}
                >
                  {/* Country code */}
                  <View style={styles.countryCode}>
                    <Text style={styles.countryCodeFlag}>🇱🇰</Text>
                    <Text style={styles.countryCodeText}>+94</Text>
                    <View style={styles.countryCodeDivider} />
                  </View>

                  <TextInput
                    style={styles.input}
                    placeholder="77 123 4567"
                    placeholderTextColor="#BDBDBD"
                    value={phone}
                    onChangeText={(t) => {
                      setPhone(t);
                      if (phoneError) setPhoneError("");
                    }}
                    keyboardType="phone-pad"
                    maxLength={12}
                    onFocus={handlePhoneFocus}
                    onBlur={handlePhoneBlur}
                  />

                  {phone.length > 0 && (
                    <TouchableOpacity
                      onPress={() => setPhone("")}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="close-circle" size={18} color="#BDBDBD" />
                    </TouchableOpacity>
                  )}
                </Animated.View>

                {/* Error */}
                {phoneError ? (
                  <View style={styles.errorRow}>
                    <Ionicons
                      name="alert-circle-outline"
                      size={13}
                      color="#FF5252"
                    />
                    <Text style={styles.errorText}>{phoneError}</Text>
                  </View>
                ) : (
                  <Text style={styles.hintText}>
                    📩 OTP will be sent to this number
                  </Text>
                )}
              </Animated.View>

              {/* Info box */}
              <Animated.View
                style={[
                  styles.infoBox,
                  {
                    opacity: field2Anim,
                    transform: [{ translateY: field2TranslateY }],
                  },
                ]}
              >
                <Ionicons
                  name="information-circle-outline"
                  size={16}
                  color="#FF7A3C"
                />
                <Text style={styles.infoBoxText}>
                  Enter your registered phone number. A 6-digit OTP will be sent
                  via SMS.
                </Text>
              </Animated.View>
            </View>

            {/* Login Button */}
            <Animated.View
              style={[
                { transform: [{ scale: btnScaleAnim }] },
                styles.btnWrapper,
              ]}
            >
              <TouchableOpacity
                onPress={handleLogin}
                activeOpacity={0.9}
                disabled={loading}
              >
                <LinearGradient
                  colors={theme.btnGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.loginBtn}
                >
                  {/* Left icon */}
                  <View style={styles.loginBtnIconCircle}>
                    {loading ? (
                      <View
                        style={[
                          styles.loadingSpinner,
                          { borderColor: theme.focusColor },
                        ]}
                      />
                    ) : (
                      <Ionicons
                        name="send"
                        size={18}
                        color={theme.focusColor}
                      />
                    )}
                  </View>

                  <Text style={styles.loginBtnText}>
                    {loading ? "Sending OTP..." : "Send OTP"}
                  </Text>

                  {!loading && (
                    <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>

            {/* Divider */}
            <Animated.View
              style={[
                styles.divider,
                {
                  opacity: field2Anim,
                  transform: [{ translateY: field2TranslateY }],
                },
              ]}
            >
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>or continue with</Text>
              <View style={styles.dividerLine} />
            </Animated.View>

            {/* Social Buttons */}
            <Animated.View
              style={[
                styles.socialRow,
                {
                  opacity: field2Anim,
                  transform: [{ translateY: field2TranslateY }],
                },
              ]}
            >
              {[
                {
                  icon: "🇬",
                  label: "Google",
                  bg: "#FFFFFF",
                  border: "#E8E8E8",
                  color: "#424242",
                },
                {
                  icon: "📘",
                  label: "Facebook",
                  bg: "#1877F2",
                  border: "#1877F2",
                  color: "#FFFFFF",
                },
              ].map((social, i) => (
                <TouchableOpacity
                  key={i}
                  style={[
                    styles.socialBtn,
                    {
                      backgroundColor: social.bg,
                      borderColor: social.border,
                    },
                  ]}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 20 }}>{social.icon}</Text>
                  <Text style={[styles.socialBtnText, { color: social.color }]}>
                    {social.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </Animated.View>

            {/* Register link */}
            <Animated.View
              style={[
                styles.footer,
                {
                  opacity: field3Anim,
                  transform: [{ translateY: field3TranslateY }],
                },
              ]}
            >
              <Text style={styles.footerText}>New to Eats? </Text>
              <TouchableOpacity
                onPress={onGoToRegister}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={[styles.registerLink, { color: theme.linkColor }]}>
                  Create Account
                </Text>
              </TouchableOpacity>
            </Animated.View>

            {/* Terms */}
            <Animated.View
              style={[
                styles.termsRow,
                {
                  opacity: field3Anim,
                  transform: [{ translateY: field3TranslateY }],
                },
              ]}
            >
              <Text style={styles.termsText}>
                By signing in, you agree to our{" "}
                <Text style={styles.termsLink}>Terms of Service</Text> and{" "}
                <Text style={styles.termsLink}>Privacy Policy</Text>
              </Text>
            </Animated.View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

// ─── STYLES ──────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F6FA",
  },

  // ── Header ──
  headerWrapper: { zIndex: 10 },

  header: {
    paddingHorizontal: 24,
    paddingBottom: 32,
    overflow: "hidden",
    alignItems: "center",
  },

  headerCurve: {
    position: "absolute",
    bottom: -1,
    left: 0,
    right: 0,
    height: 32,
    backgroundColor: "#F5F6FA",
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },

  // Logo
  logoWrapper: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    position: "relative",
  },

  logoBox: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.3)",
  },

  logoEmoji: { fontSize: 38 },

  logoPulseRing: {
    position: "absolute",
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.2)",
  },

  headerTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.5,
    marginBottom: 6,
    textAlign: "center",
  },

  headerSub: {
    fontSize: 14,
    color: "rgba(255,255,255,0.82)",
    marginBottom: 20,
    textAlign: "center",
  },

  // Info pills
  infoPillsRow: {
    flexDirection: "row",
    gap: 8,
  },

  infoPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },

  infoPillIcon: { fontSize: 14 },

  infoPillText: {
    fontSize: 10,
    fontWeight: "600",
    color: "rgba(255,255,255,0.9)",
  },

  // ── Form ──
  formScroll: { flex: 1, marginTop: -18 },

  formContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
  },

  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
  },

  // Welcome row
  welcomeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
    backgroundColor: "#FFF5F0",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "#FFD0B8",
  },

  welcomeIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#FF7A3C",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  welcomeIcon: { fontSize: 22 },

  welcomeTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#212121",
    marginBottom: 2,
  },

  welcomeSub: {
    fontSize: 12,
    color: "#9E9E9E",
  },

  // Input
  inputGroup: { marginBottom: 16 },

  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#424242",
    marginBottom: 8,
  },

  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 54,
    borderWidth: 1.5,
    gap: 8,
  },

  // Country code
  countryCode: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingRight: 4,
  },

  countryCodeFlag: { fontSize: 18 },

  countryCodeText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#424242",
  },

  countryCodeDivider: {
    width: 1.5,
    height: 22,
    backgroundColor: "#E0E0E0",
    marginLeft: 6,
  },

  input: {
    flex: 1,
    fontSize: 16,
    color: "#212121",
    fontWeight: "600",
    letterSpacing: 0.5,
  },

  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },

  errorText: {
    fontSize: 12,
    color: "#FF5252",
    fontWeight: "500",
  },

  hintText: {
    fontSize: 12,
    color: "#9E9E9E",
    marginTop: 6,
  },

  // Info box
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#FFF5F0",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#FFD0B8",
    marginTop: 4,
  },

  infoBoxText: {
    flex: 1,
    fontSize: 12,
    color: "#757575",
    lineHeight: 18,
  },

  // ── Login Button ──
  btnWrapper: {
    marginBottom: 20,
    shadowColor: "#FF7A3C",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 10,
    borderRadius: 18,
  },

  loginBtn: {
    height: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    borderRadius: 18,
  },

  loginBtnIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
  },

  loadingSpinner: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: "#FF7A3C",
    borderTopColor: "transparent",
  },

  loginBtnText: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: 0.2,
  },

  // ── Divider ──
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },

  dividerLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: "#F0F0F0",
    borderRadius: 1,
  },

  dividerText: {
    fontSize: 12,
    color: "#9E9E9E",
    fontWeight: "500",
  },

  // ── Social ──
  socialRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 28,
  },

  socialBtn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1.5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },

  socialBtnText: {
    fontSize: 14,
    fontWeight: "600",
  },

  // ── Footer ──
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },

  footerText: {
    fontSize: 14,
    color: "#9E9E9E",
  },

  registerLink: {
    fontSize: 14,
    fontWeight: "800",
    color: "#FF7A3C",
    textDecorationLine: "underline",
  },

  // ── Terms ──
  termsRow: {
    alignItems: "center",
    paddingHorizontal: 20,
  },

  termsText: {
    fontSize: 11,
    color: "#BDBDBD",
    textAlign: "center",
    lineHeight: 18,
  },

  termsLink: {
    color: "#FF7A3C",
    fontWeight: "600",
  },
});
