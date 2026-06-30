// screens/RegisterScreen.tsx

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

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// ─── Just change THEME variable to switch colors ───
// ✅ Change this to: 'orange' | 'dark' | 'red' | 'brown'
const THEME: "orange" | "dark" | "red" | "brown" = "brown";

// ─── Theme Configs ────────────────────────────────────────────────
const THEMES = {
  brown: {
    gradient: ["#3B2514", "#5A371F", "#D4AF37"] as const,
    focusColor: "#66B2A6",
    btnGradient: ["#5A371F", "#3B2514", "#2A1A0E"] as const,
    btnShadow: "#1A120B",
    checkboxBg: "#66B2A6",
    checkboxBorder: "#66B2A6",
    linkColor: "#66B2A6",
    termsLink: "#66B2A6",
    iconColor: "#66B2A6",
    spinnerColor: "#F5EFE6",
  },
  orange: {
    gradient: ["#FF9347", "#FF7A3C", "#FF6B2B"] as const,
    focusColor: "#FF7A3C",
    btnGradient: ["#FF9347", "#FF7A3C", "#FF6B2B"] as const,
    btnShadow: "#FF7A3C",
    checkboxBg: "#FF7A3C",
    checkboxBorder: "#FF7A3C",
    linkColor: "#FF7A3C",
    termsLink: "#FF7A3C",
    iconColor: "#FF7A3C",
    spinnerColor: "#FF7A3C",
  },
  dark: {
    gradient: ["#1A2F4F", "#152640", "#0F1D30"] as const,
    focusColor: "#4FC3F7",
    btnGradient: ["#1A2F4F", "#152640", "#0F1D30"] as const,
    btnShadow: "#1A2F4F",
    checkboxBg: "#4FC3F7",
    checkboxBorder: "#4FC3F7",
    linkColor: "#4FC3F7",
    termsLink: "#4FC3F7",
    iconColor: "#4FC3F7",
    spinnerColor: "#4FC3F7",
  },
  red: {
    gradient: ["#EE1C25", "#C4121A", "#8B0000"] as const,
    focusColor: "#EE1C25",
    btnGradient: ["#EE1C25", "#C4121A", "#8B0000"] as const,
    btnShadow: "#EE1C25",
    checkboxBg: "#EE1C25",
    checkboxBorder: "#EE1C25",
    linkColor: "#EE1C25",
    termsLink: "#EE1C25",
    iconColor: "#EE1C25",
    spinnerColor: "#EE1C25",
  },
};

// ─── Types ────────────────────────────────────────────────────────
interface RegisterScreenProps {
  onRegister: (email: string, pass: string, name: string) => void;
  onGoToLogin: () => void;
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

// ─── Input Field ──────────────────────────────────────────────────
const InputField = ({
  label,
  placeholder,
  value,
  onChangeText,
  icon,
  keyboardType,
  autoCapitalize,
  secureTextEntry,
  rightElement,
  error,
  index,
  theme,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (t: string) => void;
  icon: string;
  keyboardType?: any;
  autoCapitalize?: any;
  secureTextEntry?: boolean;
  rightElement?: React.ReactNode;
  error?: string;
  index: number;
  theme: (typeof THEMES)[keyof typeof THEMES];
}) => {
  const [focused, setFocused] = useState(false);
  const borderAnim = useRef(new Animated.Value(0)).current;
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

  const handleFocus = () => {
    setFocused(true);
    Animated.spring(borderAnim, {
      toValue: 1,
      friction: 8,
      useNativeDriver: false,
    }).start();
  };

  const handleBlur = () => {
    setFocused(false);
    Animated.spring(borderAnim, {
      toValue: 0,
      friction: 8,
      useNativeDriver: false,
    }).start();
  };

  const borderColor = borderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [
      error ? "#FF5252" : "#E8E8E8",
      error ? "#FF5252" : theme.focusColor,
    ],
  });

  const bgColor = borderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["#F5F6FA", "#FFFFFF"],
  });

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [30, 0],
  });

  return (
    <Animated.View
      style={[
        styles.inputGroup,
        {
          opacity: slideAnim,
          transform: [{ translateY }],
        },
      ]}
    >
      <Text style={styles.label}>{label}</Text>
      <Animated.View
        style={[
          styles.inputWrapper,
          {
            borderColor,
            backgroundColor: bgColor,
          },
        ]}
      >
        <Ionicons
          name={icon as any}
          size={20}
          color={focused ? theme.focusColor : "#BDBDBD"}
        />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor="#BDBDBD"
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize || "sentences"}
          secureTextEntry={secureTextEntry}
          onFocus={handleFocus}
          onBlur={handleBlur}
        />
        {rightElement}
      </Animated.View>
      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle-outline" size={13} color="#FF5252" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════
export default function RegisterScreen({
  onRegister,
  onGoToLogin,
}: RegisterScreenProps) {
  const insets = useSafeAreaInsets();
  const theme = THEMES[THEME];

  // Form state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [agreed, setAgreed] = useState(false);

  // Animations
  const headerAnim = useRef(new Animated.Value(0)).current;
  const contentAnim = useRef(new Animated.Value(0)).current;
  const btnScaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    StatusBar.setBarStyle("light-content");
    Animated.stagger(120, [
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
  }, []);

  // Validate
  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!name.trim() || name.trim().length < 2) {
      newErrors.name = "Enter a valid full name";
    }
    if (!phone.trim() || phone.replace(/\D/g, "").length < 9) {
      newErrors.phone = "Enter a valid phone number";
    }
    if (password.length < 6) {
      newErrors.password = "Password must be at least 6 characters";
    }
    if (confirmPassword !== password) {
      newErrors.confirmPassword = "Passwords do not match";
    }
    if (!agreed) {
      newErrors.terms = "Please agree to terms & conditions";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleRegister = async () => {
    if (!validate()) return;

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
      await onRegister("", password, name);
    } finally {
      setLoading(false);
    }
  };

  const headerTranslateY = headerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, 0],
  });

  // Password strength
  const getPasswordStrength = () => {
    if (password.length < 6)
      return { level: 1, label: "Weak", color: "#FF5252" };
    if (password.length < 8)
      return { level: 2, label: "Fair", color: "#FF9800" };
    if (/[A-Z]/.test(password) && /[0-9]/.test(password))
      return { level: 4, label: "Strong 💪", color: "#2196F3" };
    return { level: 3, label: "Good", color: "#4CAF50" };
  };
  const strength = getPasswordStrength();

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
        {/* ✅ ORANGE gradient (removed red/black) */}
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
          <Text style={styles.headerTitle}>Create Account</Text>
          <Text style={styles.headerSub}>
            Join Grand Oceanpark & enjoy amazing food! 🎉
          </Text>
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
              { paddingBottom: insets.bottom + 40, paddingTop: 20 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            {/* Form Card */}
            <View style={styles.formCard}>
              {/* Full Name */}
              <InputField
                label="Full Name"
                placeholder="e.g. Kasun Perera"
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  if (errors.name) setErrors({ ...errors, name: "" });
                }}
                icon="person-outline"
                error={errors.name}
                index={0}
                theme={theme}
              />

              {/* Phone Number */}
              <InputField
                label="Phone Number"
                placeholder="+94 77 123 4567"
                value={phone}
                onChangeText={(t) => {
                  setPhone(t);
                  if (errors.phone) setErrors({ ...errors, phone: "" });
                }}
                icon="call-outline"
                keyboardType="phone-pad"
                autoCapitalize="none"
                error={errors.phone}
                index={1}
                theme={theme}
              />

              {/* Password */}
              <InputField
                label="Password"
                placeholder="At least 6 characters"
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  if (errors.password) setErrors({ ...errors, password: "" });
                }}
                icon="lock-closed-outline"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                error={errors.password}
                index={3}
                theme={theme}
                rightElement={
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={20}
                      color="#BDBDBD"
                    />
                  </TouchableOpacity>
                }
              />

              {/* Password strength */}
              {password.length > 0 && (
                <View style={styles.strengthWrapper}>
                  <View style={styles.strengthBars}>
                    {[1, 2, 3, 4].map((level) => (
                      <View
                        key={level}
                        style={[
                          styles.strengthBar,
                          {
                            backgroundColor:
                              level <= strength.level
                                ? strength.color
                                : "#E8E8E8",
                          },
                        ]}
                      />
                    ))}
                  </View>
                  <Text
                    style={[styles.strengthLabel, { color: strength.color }]}
                  >
                    {strength.label}
                  </Text>
                </View>
              )}

              {/* Confirm Password */}
              <InputField
                label="Confirm Password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChangeText={(t) => {
                  setConfirmPassword(t);
                  if (errors.confirmPassword)
                    setErrors({ ...errors, confirmPassword: "" });
                }}
                icon="shield-checkmark-outline"
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                error={errors.confirmPassword}
                index={4}
                theme={theme}
                rightElement={
                  <TouchableOpacity
                    onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons
                      name={
                        showConfirmPassword ? "eye-off-outline" : "eye-outline"
                      }
                      size={20}
                      color="#BDBDBD"
                    />
                  </TouchableOpacity>
                }
              />

              {/* Terms & Conditions */}
              <TouchableOpacity
                style={styles.termsRow}
                onPress={() => {
                  setAgreed(!agreed);
                  if (errors.terms) setErrors({ ...errors, terms: "" });
                }}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.checkbox,
                    agreed && {
                      backgroundColor: theme.checkboxBg,
                      borderColor: theme.checkboxBorder,
                    },
                    errors.terms && styles.checkboxError,
                  ]}
                >
                  {agreed && (
                    <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                  )}
                </View>
                <Text style={styles.termsText}>
                  I agree to the{" "}
                  <Text style={[styles.termsLink, { color: theme.termsLink }]}>
                    Terms & Conditions
                  </Text>{" "}
                  and{" "}
                  <Text style={[styles.termsLink, { color: theme.termsLink }]}>
                    Privacy Policy
                  </Text>
                </Text>
              </TouchableOpacity>

              {errors.terms && (
                <View style={[styles.errorRow, { marginTop: -8 }]}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={13}
                    color="#FF5252"
                  />
                  <Text style={styles.errorText}>{errors.terms}</Text>
                </View>
              )}
            </View>

            {/* ✅ ORANGE Register Button (removed red/black gradient) */}
            <Animated.View style={{ transform: [{ scale: btnScaleAnim }] }}>
              <TouchableOpacity
                onPress={handleRegister}
                activeOpacity={0.9}
                disabled={loading}
                style={[
                  styles.registerBtnWrapper,
                  { shadowColor: theme.btnShadow },
                ]}
              >
                <LinearGradient
                  colors={theme.btnGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.registerBtn}
                >
                  <View style={styles.registerBtnIconCircle}>
                    {loading ? (
                      <View
                        style={[
                          styles.loadingSpinner,
                          { borderColor: theme.spinnerColor },
                        ]}
                      />
                    ) : (
                      <Ionicons
                        name="person-add"
                        size={18}
                        color={theme.iconColor}
                      />
                    )}
                  </View>

                  <Text style={styles.registerBtnText}>
                    {loading ? "Creating Account..." : "Create Account"}
                  </Text>

                  {!loading && (
                    <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
                  )}
                </LinearGradient>
              </TouchableOpacity>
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
    color: "rgba(255,255,255,0.85)",
    marginBottom: 20,
    textAlign: "center",
  },

  // Features row
  featuresRow: {
    flexDirection: "row",
    gap: 8,
  },

  featureItem: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    gap: 4,
  },

  featureEmoji: { fontSize: 18 },

  featureText: {
    fontSize: 10,
    fontWeight: "600",
    color: "rgba(255,255,255,0.9)",
    textAlign: "center",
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

  // ── Input Field ──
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
    height: 52,
    borderWidth: 1.5,
    gap: 10,
  },

  input: {
    flex: 1,
    fontSize: 15,
    color: "#212121",
    height: "100%",
  },

  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 5,
  },

  errorText: {
    fontSize: 12,
    color: "#FF5252",
    fontWeight: "500",
  },

  // Password strength
  strengthWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: -6,
    marginBottom: 12,
  },

  strengthBars: {
    flexDirection: "row",
    gap: 4,
    flex: 1,
  },

  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },

  strengthLabel: {
    fontSize: 11,
    fontWeight: "700",
    width: 60,
    textAlign: "right",
  },

  // Terms checkbox
  termsRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 4,
    marginBottom: 12,
  },

  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: "#E0E0E0",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 1,
  },

  // ✅ ORANGE checkbox active (removed red)
  checkboxError: {
    borderColor: "#FF5252",
  },

  termsText: {
    flex: 1,
    fontSize: 13,
    color: "#757575",
    lineHeight: 20,
  },

  termsLink: {
    fontWeight: "600",
  },

  // ── Register Button ──
  registerBtnWrapper: {
    borderRadius: 18,
    overflow: "hidden",
    marginBottom: 20,
    shadowColor: "#FF7A3C",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 10,
  },

  registerBtn: {
    height: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    borderRadius: 18,
  },

  registerBtnIconCircle: {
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

  registerBtnText: {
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
    fontSize: 13,
    color: "#9E9E9E",
    fontWeight: "500",
  },

  // ── Social ──
  socialRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 24,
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

  loginLink: {
    fontSize: 14,
    fontWeight: "800",
    textDecorationLine: "underline",
  },

  // Terms footer
  termsFooterRow: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 8,
  },

  termsFooterText: {
    fontSize: 11,
    color: "#BDBDBD",
    textAlign: "center",
    lineHeight: 18,
  },

  termsFooterLink: {
    fontWeight: "600",
  },
});
