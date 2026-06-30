import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    Dimensions,
    Image,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width } = Dimensions.get("window");

// ─── Theme Configs ────────────────────────────────────────────────
const THEME = {
  gradient: ["#3B2514", "#5A371F", "#D4AF37"],
  focusColor: "#66B2A6",
  btnGradient: ["#5A371F", "#3B2514", "#2A1A0E"],
  btnShadow: "#1A120B",
  iconColor: "#66B2A6",
  spinnerColor: "#F5EFE6",
  accentGold: "#D4AF37",
};

function FloatingCircle({ size, style, delay }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1,
          duration: 4200,
          delay,
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: 4200,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, [anim, delay]);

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
}

export default function OtpScreen({
  onBack,
  phoneE164,
  onVerifyOtp,
  onResendOtp,
}) {
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState(["1", "2", "3", "4", "5", "6"]);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [timer, setTimer] = useState(45);
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const inputRefs = useRef([]);

  // ── Animations ──
  const iconScale = useRef(new Animated.Value(1)).current;
  const contentY = useRef(new Animated.Value(40)).current;
  const contentOp = useRef(new Animated.Value(0)).current;

  const boxScales = useRef(
    [...Array(6)].map(() => new Animated.Value(0.9)),
  ).current;
  const boxOps = useRef([...Array(6)].map(() => new Animated.Value(0))).current;

  const btnScale = useRef(new Animated.Value(1)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const checkScale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Phone pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(iconScale, {
          toValue: 1.05,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(iconScale, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
    ).start();

    // Content fade in
    Animated.parallel([
      Animated.timing(contentY, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(contentOp, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();

    // Staggered boxes
    Animated.stagger(
      50,
      boxScales.map((scale, i) =>
        Animated.parallel([
          Animated.spring(scale, { toValue: 1, useNativeDriver: true }),
          Animated.timing(boxOps[i], {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
        ]),
      ),
    ).start();
  }, []);

  // Countdown timer
  useEffect(() => {
    let interval = null;
    if (timer > 0) {
      interval = setInterval(() => {
        setTimer((t) => t - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timer]);

  const triggerShake = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    Animated.sequence([
      Animated.timing(shakeAnim, {
        toValue: 10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnim, {
        toValue: -10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnim, {
        toValue: 10,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnim, {
        toValue: 0,
        duration: 50,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const showSuccess = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsSuccess(true);
    Animated.spring(checkScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 12,
      bounciness: 12,
    }).start();
  };

  const handleVerify = async (fullCode) => {
    setLoading(true);
    try {
      await onVerifyOtp(fullCode || code.join(""));
      showSuccess();
      // Wait for success animation before parent navigates away
      setTimeout(() => {}, 800);
    } catch {
      triggerShake();
      setCode(["", "", "", "", "", ""]);
      setFocusedIndex(0);
      inputRefs.current[0]?.focus();
    } finally {
      if (!isSuccess) setLoading(false);
    }
  };

  const handleChange = (text, index) => {
    // Clean input to keep only numbers
    const val = text.replace(/[^0-9]/g, "");

    // Handle Paste (if multiple digits entered at once)
    if (val.length > 1) {
      const parts = val.slice(0, 6).split("");
      const newCode = [...code];
      parts.forEach((p, i) => {
        if (index + i < 6) newCode[index + i] = p;
      });
      setCode(newCode);

      const nextIdx = Math.min(5, index + parts.length);
      setFocusedIndex(nextIdx);
      setTimeout(() => inputRefs.current[nextIdx]?.focus(), 10);

      if (newCode.every((d) => d !== "")) handleVerify(newCode.join(""));
      return;
    }

    // Handle single digit entry
    const newCode = [...code];
    newCode[index] = val;
    setCode(newCode);

    if (val) {
      // If a digit was entered, move to next box
      if (index < 5) {
        setFocusedIndex(index + 1);
        setTimeout(() => inputRefs.current[index + 1]?.focus(), 10);
      } else {
        // Last box filled, verify
        handleVerify(newCode.join(""));
      }
    }
  };

  const handleKeyPress = (e, index) => {
    if (e.nativeEvent.key === "Backspace") {
      if (!code[index] && index > 0) {
        // Box is empty, move back and clear previous box
        const newCode = [...code];
        newCode[index - 1] = "";
        setCode(newCode);
        setFocusedIndex(index - 1);
        setTimeout(() => inputRefs.current[index - 1]?.focus(), 10);
      }
    }
  };

  const handleResend = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTimer(45);
    onResendOtp?.();
  };

  const pressBtnIn = () =>
    Animated.spring(btnScale, {
      toValue: 0.96,
      useNativeDriver: true,
      speed: 30,
    }).start();
  const pressBtnOut = () =>
    Animated.spring(btnScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
    }).start();

  const isFull = code.every((d) => d !== "");
  const formatTime = () => `00:${timer.toString().padStart(2, "0")}`;

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle="light-content"
        translucent
        backgroundColor="transparent"
      />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.headerWrapper}>
            <LinearGradient
              colors={THEME.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.header}
            >
              <FloatingCircle
                size={180}
                style={{ top: -60, right: -50, opacity: 0.1 }}
                delay={0}
              />
              <FloatingCircle
                size={100}
                style={{ top: 35, left: -30, opacity: 0.08 }}
                delay={1200}
              />
              <FloatingCircle
                size={60}
                style={{ bottom: 18, right: 85, opacity: 0.12 }}
                delay={600}
              />
              <FloatingCircle
                size={40}
                style={{ top: 22, right: 140, opacity: 0.07 }}
                delay={1800}
              />

              <View style={styles.headerTopRow}>
                <Pressable
                  onPress={onBack}
                  hitSlop={10}
                  style={styles.headerBackBtn}
                >
                  <Ionicons name="chevron-back" size={22} color="#fff" />
                </Pressable>
              </View>

              <View style={styles.headerCenter}>
                <View
                  style={[
                    styles.logoWrapper,
                    {
                      borderRadius: 15,
                      padding: 5,
                      backgroundColor: "rgba(59, 37, 20, 0.3)",
                      borderWidth: 0,
                    },
                  ]}
                >
                  <Image
                    source={require("../assets/images/logorest.png")}
                    style={{ width: 130, height: 130 }}
                    resizeMode="contain"
                  />
                </View>

                <Text style={styles.headerTitle}>OTP Verification</Text>
                <Text style={styles.headerSub}>
                  Enter the 6-digit code sent to{" "}
                  <Text style={styles.headerPhone}>
                    {phoneE164 || "+94 77 XXX XXXX"}
                  </Text>
                </Text>
              </View>
            </LinearGradient>
            <View style={styles.headerCurve} />
          </View>

          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Animated.View
              style={[
                styles.card,
                { opacity: contentOp, transform: [{ translateY: contentY }] },
              ]}
            >
              <View style={styles.cardTopRow}>
                <View style={styles.cardIconBox}>
                  <Text style={styles.cardIcon}>📱</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Enter Verification Code</Text>
                  <Text style={styles.cardSub}>
                    We’ll auto-verify once complete.
                  </Text>
                </View>
              </View>

              <Animated.View
                style={[
                  styles.codeWrap,
                  { transform: [{ translateX: shakeAnim }] },
                ]}
              >
                <View style={styles.codeRow}>
                  {code.map((digit, i) => (
                    <OtpBox
                      key={i}
                      digit={digit}
                      isActive={focusedIndex === i}
                      isSuccess={isSuccess}
                      boxScale={boxScales[i]}
                      boxOp={boxOps[i]}
                      onChange={(v) => handleChange(v, i)}
                      onKeyPress={(e) => handleKeyPress(e, i)}
                      onFocus={() => setFocusedIndex(i)}
                      inputRef={(r) => (inputRefs.current[i] = r)}
                    />
                  ))}
                </View>
              </Animated.View>

              <View style={styles.timerWrap}>
                <Ionicons
                  name="time-outline"
                  size={16}
                  color={timer < 10 ? "#FF5252" : "#757575"}
                />
                <Text
                  style={[styles.timerText, timer < 10 && { color: "#FF5252" }]}
                >
                  Resend code in {formatTime()}
                </Text>
              </View>

              <Animated.View
                style={{ marginTop: 18, transform: [{ scale: btnScale }] }}
              >
                <Pressable
                  onPress={() => handleVerify(code.join(""))}
                  onPressIn={pressBtnIn}
                  onPressOut={pressBtnOut}
                  disabled={!isFull || loading || isSuccess}
                  style={styles.verifyBtnWrapper}
                >
                  <LinearGradient
                    colors={
                      isSuccess
                        ? ["#10B981", "#10B981"]
                        : isFull && !loading
                          ? ["#3B2514", "#5A371F", "#D4AF37"]
                          : ["#E0E0E0", "#BDBDBD"]
                    }
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.verifyBtn}
                  >
                    {loading ? (
                      <ActivityIndicator color="#fff" size={22} />
                    ) : isSuccess ? (
                      <Animated.View
                        style={{ transform: [{ scale: checkScale }] }}
                      >
                        <Ionicons name="checkmark" size={26} color="#fff" />
                      </Animated.View>
                    ) : (
                      <>
                        <Text style={styles.verifyBtnText}>Verify</Text>
                        <Ionicons
                          name="checkmark-circle-outline"
                          size={20}
                          color="#fff"
                        />
                      </>
                    )}
                  </LinearGradient>
                </Pressable>
                {isFull && !loading && !isSuccess && (
                  <View style={styles.btnGlow} pointerEvents="none" />
                )}
              </Animated.View>

              <View style={styles.resendWrap}>
                <Text style={styles.resendText}>Didn't receive? </Text>
                <Pressable
                  onPress={handleResend}
                  disabled={timer > 0}
                  hitSlop={10}
                >
                  <Text
                    style={[
                      styles.resendLink,
                      timer > 0 && styles.resendDisabled,
                    ]}
                  >
                    Resend
                  </Text>
                </Pressable>
              </View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function OtpBox({
  digit,
  isActive,
  isSuccess,
  boxScale,
  boxOp,
  onChange,
  onKeyPress,
  onFocus,
  inputRef,
}) {
  const isFilled = digit !== "";

  return (
    <Animated.View
      style={[
        styles.boxContainer,
        { transform: [{ scale: boxScale }], opacity: boxOp },
      ]}
    >
      <View
        style={[
          styles.boxInner,
          isActive && styles.boxActive,
          isFilled && styles.boxFilled,
          isSuccess && styles.boxSuccess,
        ]}
      >
        <TextInput
          ref={inputRef}
          style={[styles.boxInput, isSuccess && { color: "#10B981" }]}
          value={digit}
          onChangeText={onChange}
          onKeyPress={onKeyPress}
          keyboardType="number-pad"
          maxLength={6}
          onFocus={onFocus}
          caretHidden={true}
          selectionColor="transparent"
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#F5F6FA",
  },
  headerWrapper: {
    backgroundColor: "#3B2514",
  },
  header: {
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 26,
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
  },
  headerBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
  },
  headerCenter: {
    marginTop: 12,
    alignItems: "center",
  },
  logoWrapper: {
    width: 92,
    height: 92,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  logoBox: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.22)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.30)",
    alignItems: "center",
    justifyContent: "center",
  },
  logoEmoji: {
    fontSize: 28,
  },
  logoPulseRing: {
    position: "absolute",
    width: 92,
    height: 92,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.35)",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#fff",
    letterSpacing: 0.2,
  },
  headerSub: {
    marginTop: 6,
    fontSize: 13.5,
    color: "rgba(255,255,255,0.92)",
    textAlign: "center",
    lineHeight: 18,
    paddingHorizontal: 10,
  },
  headerPhone: {
    fontWeight: "800",
    color: "#fff",
  },
  headerCurve: {
    height: 28,
    backgroundColor: "#F5F6FA",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -10,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 4,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 6,
  },
  cardIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#F5EFE6",
    alignItems: "center",
    justifyContent: "center",
  },
  cardIcon: {
    fontSize: 18,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#3B2514",
  },
  cardSub: {
    marginTop: 2,
    fontSize: 12.5,
    color: "#757575",
  },

  /* OTP Boxes Structure */
  codeWrap: {
    marginTop: 16,
    alignItems: "center",
    gap: 12,
  },
  codeRow: {
    flexDirection: "row",
    gap: 12,
  },
  boxContainer: {
    width: 44,
    height: 54,
  },
  boxInner: {
    width: "100%",
    height: "100%",
    backgroundColor: "#fff",
    borderWidth: 2,
    borderColor: "#E0E0E0",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  boxActive: {
    borderColor: "#D4AF37",
    backgroundColor: "rgba(212, 175, 55, 0.05)",
  },
  boxFilled: {
    borderColor: "#3B2514",
    backgroundColor: "#F5EFE6",
  },
  boxSuccess: {
    borderColor: "#10B981",
    backgroundColor: "#E8F5E9",
  },
  boxInput: {
    ...StyleSheet.absoluteFillObject,
    textAlign: "center",
    fontSize: 24,
    fontWeight: "800",
    color: "#3B2514",
  },

  /* Timer */
  timerWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
    gap: 6,
  },
  timerText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#757575",
  },

  /* Verify Btn */
  verifyBtnWrapper: {
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
  },
  verifyBtn: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  verifyBtnText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "800",
  },
  btnGlow: {
    position: "absolute",
    bottom: -6,
    left: 20,
    right: 20,
    height: 30,
    borderRadius: 16,
    backgroundColor: "#3B2514",
    opacity: 0.25,
    zIndex: -1,
  },

  /* Resend */
  resendWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
  },
  resendText: {
    fontSize: 14,
    color: "#757575",
    fontWeight: "500",
  },
  resendLink: {
    fontSize: 14,
    color: "#3B2514",
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  resendDisabled: {
    color: "#BDBDBD",
    textDecorationLine: "none",
  },
});
