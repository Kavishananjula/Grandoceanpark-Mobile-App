import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    Dimensions,
    Keyboard,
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
import FooterNav from "../../components/FooterNav";
import { useCart } from "../../context/CartContext";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const STATUSBAR_HEIGHT =
  StatusBar.currentHeight || (Platform.OS === "ios" ? 44 : 0);

// ─── Types ────────────────────────────────────────────────────────
type ScanState = "idle" | "scanning" | "success" | "error";

// ─── Helpers ──────────────────────────────────────────────────────
const getGreeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { text: "Good Morning", icon: "☀️" };
  if (h >= 12 && h < 17) return { text: "Good Afternoon", icon: "🌤️" };
  if (h >= 17 && h < 21) return { text: "Good Evening", icon: "🌆" };
  return { text: "Good Night", icon: "🌙" };
};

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
    outputRange: [0, -20],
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

// ══════════════════════════════════════════════════════════════════
// HEADER
// ══════════════════════════════════════════════════════════════════
const ScanHeader = ({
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
  const greeting = getGreeting();
  const initial = customerName ? customerName.charAt(0).toUpperCase() : "U";
  const translateY = headerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-80, 0],
  });

  return (
    <Animated.View
      style={[
        styles.headerWrapper,
        { opacity: headerAnim, transform: [{ translateY }] },
      ]}
    >
      <LinearGradient
        colors={["#3B2514", "#5A371F", "#D4AF37"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        {/* Floating circles */}
        <FloatingCircle
          size={160}
          style={{ top: -50, right: -40, opacity: 0.08 }}
          delay={0}
        />
        <FloatingCircle
          size={90}
          style={{ top: 30, left: -25, opacity: 0.06 }}
          delay={1200}
        />
        <FloatingCircle
          size={50}
          style={{ bottom: 20, right: 70, opacity: 0.1 }}
          delay={600}
        />

        <View style={{ height: STATUSBAR_HEIGHT }} />

        {/* TOP ROW */}
        <View style={styles.headerTopRow}>
          {/* LEFT: Back + Profile */}
          <View style={styles.headerLeft}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={onBack}
              activeOpacity={0.8}
            >
              <View style={styles.backBtnInner}>
                <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
              </View>
            </TouchableOpacity>

            <View style={styles.profileArea}>
              <LinearGradient
                colors={["rgba(255,255,255,0.25)", "rgba(255,255,255,0.12)"]}
                style={styles.profileAvatar}
              >
                <Text style={styles.profileInitial}>{initial}</Text>
              </LinearGradient>
              <View style={styles.profileNameArea}>
                <View style={styles.greetingRow}>
                  <Text style={styles.greetingIcon}>{greeting.icon}</Text>
                  <Text style={styles.greetingText}>{greeting.text}</Text>
                </View>
                <Text style={styles.profileName} numberOfLines={1}>
                  {customerName}
                </Text>
              </View>
            </View>
          </View>

          {/* CENTER: Empty space (Logo removed as requested) */}
          <View style={styles.headerCenter} />

          {/* RIGHT: Dine-In badge */}
          <View style={styles.headerRight}>
            <LinearGradient
              colors={["#5A371F", "#D4AF37"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.dineInBadge}
            >
              <Text style={styles.dineInBadgeEmoji}>🍽️</Text>
              <Text style={styles.dineInBadgeText}>Dine-In</Text>
            </LinearGradient>
          </View>
        </View>

        {/* HERO SECTION */}
        <View style={styles.heroSection}>
          <View style={styles.heroIconWrapper}>
            <LinearGradient
              colors={["rgba(212,175,55,0.24)", "rgba(90,55,31,0.16)"]}
              style={styles.heroIconOuter}
            >
              <LinearGradient
                colors={["#5A371F", "#D4AF37"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.heroIconInner}
              >
                <Ionicons name="qr-code" size={36} color="#FFFFFF" />
              </LinearGradient>
            </LinearGradient>
          </View>

          <Text style={styles.heroTitle}>Scan Your Table QR</Text>
          <Text style={styles.heroSubtitle}>
            Point your camera at the QR code on your table to start ordering
          </Text>

          {/* Steps */}
          <View style={styles.heroStepsRow}>
            {[
              { num: "1", text: "Find QR on table" },
              { num: "2", text: "Scan & connect" },
              { num: "3", text: "Start ordering" },
            ].map((step, i) => (
              <React.Fragment key={i}>
                <View style={styles.heroStep}>
                  <View style={styles.heroStepNum}>
                    <Text style={styles.heroStepNumText}>{step.num}</Text>
                  </View>
                  <Text style={styles.heroStepText}>{step.text}</Text>
                </View>
                {i < 2 && (
                  <View style={styles.heroStepArrow}>
                    <Ionicons
                      name="chevron-forward"
                      size={14}
                      color="rgba(255,255,255,0.4)"
                    />
                  </View>
                )}
              </React.Fragment>
            ))}
          </View>
        </View>

        <View style={{ height: 8 }} />
      </LinearGradient>

      {/* Bottom curve */}
      <View style={styles.headerCurve} />
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// QR SCANNER BOX
// ══════════════════════════════════════════════════════════════════
const QRScannerBox = ({
  scanState,
  onScan,
  onCameraScanned,
  cameraPermission,
  requestPermission,
}: {
  scanState: ScanState;
  onScan: () => void;
  onCameraScanned: (data: string) => void;
  cameraPermission: boolean;
  requestPermission: () => void;
}) => {
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const cornerGlowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: false,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: false,
        }),
      ]),
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(cornerGlowAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: false,
        }),
        Animated.timing(cornerGlowAnim, {
          toValue: 0,
          duration: 1200,
          useNativeDriver: false,
        }),
      ]),
    ).start();

    if (scanState === "scanning") {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ]),
      ).start();
    }
  }, [scanState]);

  const scanLineTop = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["5%", "90%"],
  });

  const cornerColor = cornerGlowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["#38ef7d", "#11998e"],
  });

  const BOX_SIZE = SCREEN_WIDTH * 0.68;

  const getBoxBg = () => {
    switch (scanState) {
      case "success":
        return "rgba(76,175,80,0.12)";
      case "error":
        return "rgba(244,67,54,0.12)";
      default:
        return "rgba(255,255,255,0.04)";
    }
  };

  return (
    <Animated.View
      style={[
        styles.qrBoxWrapper,
        {
          width: BOX_SIZE,
          height: BOX_SIZE,
          transform: [{ scale: pulseAnim }],
        },
      ]}
    >
      <View style={[styles.qrBox, { backgroundColor: getBoxBg() }]}>
        {/* Actual Camera View */}
        {cameraPermission ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={({ data }) => onCameraScanned(data)}
          />
        ) : (
          <View style={styles.cameraPlaceholder}>
            <Ionicons
              name="camera-reverse-outline"
              size={40}
              color="rgba(255,255,255,0.1)"
            />
          </View>
        )}

        {/* Success overlay */}
        {scanState === "success" && (
          <View style={styles.scanSuccessOverlay}>
            <LinearGradient
              colors={["rgba(76,175,80,0.9)", "rgba(56,239,125,0.85)"]}
              style={styles.scanSuccessGrad}
            >
              <Ionicons name="checkmark-circle" size={64} color="#FFFFFF" />
              <Text style={styles.scanSuccessText}>Connected!</Text>
            </LinearGradient>
          </View>
        )}

        {/* Error overlay */}
        {scanState === "error" && (
          <View style={styles.scanSuccessOverlay}>
            <LinearGradient
              colors={["rgba(244,67,54,0.9)", "rgba(229,57,53,0.85)"]}
              style={styles.scanSuccessGrad}
            >
              <Ionicons name="close-circle" size={64} color="#FFFFFF" />
              <Text style={styles.scanSuccessText}>Invalid QR</Text>
            </LinearGradient>
          </View>
        )}

        {/* Animated scan line */}
        {scanState !== "success" && scanState !== "error" && (
          <Animated.View style={[styles.scanLine, { top: scanLineTop }]}>
            <LinearGradient
              colors={["transparent", "#38ef7d", "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.scanLineGrad}
            />
          </Animated.View>
        )}
      </View>

      {/* Corner brackets */}
      {(["TL", "TR", "BL", "BR"] as const).map((pos) => (
        <Animated.View
          key={pos}
          style={[
            styles.cornerBracket,
            pos === "TL" && styles.cornerTL,
            pos === "TR" && styles.cornerTR,
            pos === "BL" && styles.cornerBL,
            pos === "BR" && styles.cornerBR,
            {
              borderColor:
                scanState === "success"
                  ? "#4CAF50"
                  : scanState === "error"
                    ? "#F44336"
                    : (cornerColor as any),
            },
          ]}
        />
      ))}

      {/* Tap to scan / Request Permission button */}
      {!cameraPermission && scanState === "idle" && (
        <TouchableOpacity
          style={styles.tapToScanBtn}
          onPress={requestPermission}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={["#11998e", "#38ef7d"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.tapToScanGrad}
          >
            <Ionicons name="camera-outline" size={18} color="#FFFFFF" />
            <Text style={styles.tapToScanText}>Enable Camera</Text>
          </LinearGradient>
        </TouchableOpacity>
      )}
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// MANUAL TABLE INPUT
// ══════════════════════════════════════════════════════════════════
const ManualTableInput = ({
  tableNumber,
  onTableNumberChange,
  onJoin,
  isLoading,
  manualAnim,
}: {
  tableNumber: string;
  onTableNumberChange: (t: string) => void;
  onJoin: () => void;
  isLoading: boolean;
  manualAnim: Animated.Value;
}) => {
  const [focused, setFocused] = useState(false);

  const translateY = manualAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [40, 0],
  });

  return (
    <Animated.View
      style={[
        styles.manualSection,
        { opacity: manualAnim, transform: [{ translateY }] },
      ]}
    >
      <View style={styles.manualDivider}>
        <View style={styles.manualDividerLine} />
        <View style={styles.manualDividerBadge}>
          <Text style={styles.manualDividerText}>OR</Text>
        </View>
        <View style={styles.manualDividerLine} />
      </View>

      <View style={styles.manualCard}>
        <View style={styles.manualCardHeader}>
          <View style={styles.manualCardIconBox}>
            <LinearGradient
              colors={["#667eea", "#764ba2"]}
              style={styles.manualCardIconGrad}
            >
              <Ionicons name="keypad-outline" size={20} color="#FFFFFF" />
            </LinearGradient>
          </View>
          <View>
            <Text style={styles.manualCardTitle}>Enter Table Number</Text>
            <Text style={styles.manualCardSubtitle}>
              Manually enter if QR is not available
            </Text>
          </View>
        </View>

        <View style={styles.manualInputRow}>
          <View
            style={[
              styles.manualInputWrapper,
              focused && styles.manualInputFocused,
            ]}
          >
            <Ionicons
              name="restaurant-outline"
              size={18}
              color={focused ? "#11998e" : "#BDBDBD"}
            />
            <TextInput
              style={styles.manualInput}
              placeholder="Table No"
              placeholderTextColor="#BDBDBD"
              value={tableNumber}
              onChangeText={onTableNumberChange}
              keyboardType="numeric"
              maxLength={3}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
            />
            {tableNumber.length > 0 && (
              <TouchableOpacity
                onPress={() => onTableNumberChange("")}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={18} color="#BDBDBD" />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={onJoin}
            activeOpacity={0.85}
            disabled={!tableNumber.trim() || isLoading}
          >
            <LinearGradient
              colors={
                tableNumber.trim()
                  ? ["#3B2514", "#5A371F", "#D4AF37"]
                  : ["#E0E0E0", "#BDBDBD"]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.manualJoinBtn}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.manualJoinText}>Join</Text>
                  <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// CONNECTED TABLE CARD
// ══════════════════════════════════════════════════════════════════
const ConnectedTableCard = ({
  tableNumber,
  restaurantName,
  onProceed,
  onScanAgain,
  successAnim,
}: {
  tableNumber: number;
  restaurantName: string;
  onProceed: () => void;
  onScanAgain: () => void;
  successAnim: Animated.Value;
}) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 5,
      tension: 80,
      useNativeDriver: true,
    }).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.06,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, []);

  const translateY = successAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [60, 0],
  });

  return (
    <Animated.View
      style={[
        styles.connectedCard,
        {
          opacity: successAnim,
          transform: [{ translateY }, { scale: scaleAnim }],
        },
      ]}
    >
      <LinearGradient
        colors={["#0D1B2A", "#1B2A3B"]}
        style={styles.connectedCardTop}
      >
        <View style={styles.connectedBgCircle1} />
        <View style={styles.connectedBgCircle2} />

        <View style={styles.connectedStatusRow}>
          <View style={styles.connectedDot} />
          <Text style={styles.connectedStatusText}>
            Table Connected Successfully
          </Text>
        </View>

        <View style={styles.connectedTableRow}>
          <Animated.View
            style={[
              styles.connectedTableBadge,
              { transform: [{ scale: pulseAnim }] },
            ]}
          >
            <LinearGradient
              colors={["#11998e", "#38ef7d"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.connectedTableGrad}
            >
              <Text style={styles.connectedTableWord}>TABLE</Text>
              <Text style={styles.connectedTableNum}>{tableNumber}</Text>
            </LinearGradient>
          </Animated.View>

          <View style={styles.connectedTableInfo}>
            <Text style={styles.connectedRestaurantName}>{restaurantName}</Text>
            <Text style={styles.connectedTableSubtitle}>
              Dine-In • Table {tableNumber}
            </Text>
            <View style={styles.connectedReadyRow}>
              <View style={styles.connectedReadyDot} />
              <Text style={styles.connectedReadyText}>
                Table is ready for orders
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.connectedFeatures}>
          {[
            { icon: "⚡", text: "Instant ordering at your table" },
            { icon: "🔔", text: "Staff notified immediately" },
            { icon: "🍽️", text: "Fresh food served directly" },
          ].map((f, i) => (
            <View key={i} style={styles.connectedFeatureRow}>
              <Text style={styles.connectedFeatureEmoji}>{f.icon}</Text>
              <Text style={styles.connectedFeatureText}>{f.text}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>

      <View style={styles.connectedActions}>
        <TouchableOpacity
          style={styles.connectedScanAgainBtn}
          onPress={onScanAgain}
          activeOpacity={0.8}
        >
          <Ionicons name="qr-code-outline" size={18} color="#11998e" />
          <Text style={styles.connectedScanAgainText}>Scan Again</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onProceed}
          activeOpacity={0.9}
          style={styles.connectedProceedBtnWrapper}
        >
          <LinearGradient
            colors={["#11998e", "#38ef7d"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.connectedProceedBtn}
          >
            <View style={styles.connectedProceedIcon}>
              <Ionicons name="restaurant" size={18} color="#11998e" />
            </View>
            <Text style={styles.connectedProceedText}>Start Ordering</Text>
            <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// HOW IT WORKS SECTION
// ══════════════════════════════════════════════════════════════════
const HowItWorksSection = ({
  contentAnim,
}: {
  contentAnim: Animated.Value;
}) => {
  const translateY = contentAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [30, 0],
  });

  const steps = [
    {
      icon: "restaurant-outline",
      iconColor: "#5A371F",
      iconBg: "#FFF8E1",
      title: "Find Your Table QR",
      description: "Look for the QR code on your restaurant table or menu card",
    },
    {
      icon: "camera-outline",
      iconColor: "#667eea",
      iconBg: "#EDE7F6",
      title: "Scan with Camera",
      description: "Point your phone camera at the QR code and hold steady",
    },
    {
      icon: "checkmark-circle-outline",
      iconColor: "#4CAF50",
      iconBg: "#E8F5E9",
      title: "Auto-Connect",
      description: "Your device automatically connects to your table session",
    },
    {
      icon: "cart-outline",
      iconColor: "#D4AF37",
      iconBg: "#FFF8E1",
      title: "Order & Enjoy",
      description: "Browse the menu and place orders directly from your phone",
    },
  ];

  return (
    <Animated.View
      style={[
        styles.howItWorksSection,
        { opacity: contentAnim, transform: [{ translateY }] },
      ]}
    >
      <View style={styles.howItWorksHeader}>
        <LinearGradient
          colors={["#3B2514", "#5A371F", "#D4AF37"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.howItWorksHeaderBadge}
        >
          <Text style={styles.howItWorksHeaderBadgeText}>How It Works</Text>
        </LinearGradient>
      </View>

      <View style={styles.howItWorksCard}>
        {steps.map((step, index) => (
          <View key={index}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 16,
              }}
            >
              <View style={styles.howItWorksStep}>
                <View style={[styles.howItWorksStepNum, { width: 28 }]}>
                  <LinearGradient
                    colors={["#5A371F", "#D4AF37"]}
                    style={styles.howItWorksStepNumGrad}
                  >
                    <Text style={styles.howItWorksStepNumText}>
                      {index + 1}
                    </Text>
                  </LinearGradient>
                  {index < steps.length - 1 && (
                    <View style={styles.howItWorksConnector} />
                  )}
                </View>
                <View style={styles.howItWorksStepContent}>
                  <View
                    style={[
                      styles.howItWorksStepIcon,
                      { backgroundColor: step.iconBg },
                    ]}
                  >
                    <Ionicons
                      name={step.icon as any}
                      size={22}
                      color={step.iconColor}
                    />
                  </View>
                  <View style={styles.howItWorksStepText}>
                    <Text style={styles.howItWorksStepTitle}>{step.title}</Text>
                    <Text style={styles.howItWorksStepDesc}>
                      {step.description}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
            {index < steps.length - 1 && (
              <View style={styles.howItWorksStepGap} />
            )}
          </View>
        ))}
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════
export default function DineInScanScreen() {
  const router = useRouter();
  const {
    API_HOST,
    restaurantId,
    restaurantName: ctxRestName,
    customerName,
    setPendingOrderMeta,
    setLiveOrderTracking,
    tableLiveRevision,
    startDineInSession,
  } = useCart();
  const [permission, requestPermission] = useCameraPermissions();

  const activeCustomerName = customerName || "Guest";
  const activeRestaurantName = ctxRestName || "Eats";

  const [scanState, setScanState] = useState<ScanState>("idle");
  const [connectedTable, setConnectedTable] = useState<number | null>(null);
  const [tableInput, setTableInput] = useState("");
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  /** Refreshes when screen opens so new tables from admin appear */
  const [tablesHint, setTablesHint] = useState<string | null>(null);

  const fetchTables = useCallback(async () => {
    const rid = String(restaurantId || "1").trim();
    const token = await AsyncStorage.getItem("customerToken");
    const base = String(API_HOST || "").replace(/\/$/, "");

    const parse = async (res: Response) => {
      const data = await res.json().catch(() => null);
      return Array.isArray(data)
        ? data
        : Array.isArray(data?.tables)
          ? data.tables
          : [];
    };

    const urls = [
      `${base}/api/tables?restaurant_id=${encodeURIComponent(rid)}&t=${Date.now()}`,
      `${base}/api/admin/tables?restaurant_id=${encodeURIComponent(rid)}&t=${Date.now()}`,
      `${base}/api/tables?t=${Date.now()}`,
      `${base}/api/admin/tables?restaurant_id=${encodeURIComponent(rid)}&t=${Date.now()}`,
    ];

    for (const url of urls) {
      try {
        const headers: any = {};
        if (/\/api\/admin\//.test(url)) headers["x-restaurant-id"] = rid;
        const res = await fetch(url, { headers });
        if (res.ok) {
          const tables = await parse(res);
          if (tables.length) return tables;
        } else if ((res.status === 401 || res.status === 403) && token) {
          const res2 = await fetch(url, {
            headers: { ...(headers || {}), Authorization: `Bearer ${token}` },
          });
          if (res2.ok) {
            const tables = await parse(res2);
            if (tables.length) return tables;
          }
        }
      } catch {}
    }

    return [];
  }, [API_HOST, restaurantId]);

  // Animations
  const headerAnim = useRef(new Animated.Value(0)).current;
  const scanBoxAnim = useRef(new Animated.Value(0)).current;
  const contentAnim = useRef(new Animated.Value(0)).current;
  const manualAnim = useRef(new Animated.Value(0)).current;
  const successAnim = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      if (!restaurantId) return;
      let cancelled = false;
      (async () => {
        try {
          const tables = await fetchTables();
          if (cancelled || !tables.length) return;
          const nums = tables
            .map((t: { tableNumber?: number; tableNo?: number }) =>
              Number(t.tableNumber ?? t.tableNo),
            )
            .filter((n: number) => Number.isFinite(n) && n > 0)
            .sort((a: number, b: number) => a - b);
          if (nums.length) {
            setTablesHint(`Tables in this restaurant: ${nums.join(", ")}`);
          } else {
            setTablesHint(null);
          }
        } catch {
          if (!cancelled) setTablesHint(null);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [fetchTables, restaurantId, tableLiveRevision]),
  );

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", () =>
      setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardVisible(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    Animated.stagger(120, [
      Animated.spring(headerAnim, {
        toValue: 1,
        friction: 8,
        tension: 50,
        useNativeDriver: true,
      }),
      Animated.spring(scanBoxAnim, {
        toValue: 1,
        friction: 8,
        tension: 60,
        useNativeDriver: true,
      }),
      Animated.timing(manualAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(contentAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Process data from scan or manual
  const processTableSelection = async (
    tableNum: number,
    scannedRestaurantId?: string | null,
  ) => {
    if (!Number.isFinite(tableNum) || tableNum < 1) {
      setScanState("error");
      setTimeout(() => setScanState("idle"), 2000);
      return;
    }

    setIsLoading(true);
    try {
      // 1. Verify table exists and get its database ID
      const tables = await fetchTables();
      const match = tables.find(
        (t: any) =>
          Number(t?.tableNumber ?? t?.table_no ?? t?.tableNo) === tableNum,
      ) || {
        id: tableNum,
        table_no: tableNum,
        restaurant_id: scannedRestaurantId || restaurantId || "1",
        current_order_id: null,
      };

      // 2. Start a formal session on the server via Context
      // This will mark the table as 'occupied' in the admin panel/POS
      const matchedRestaurantId = String(
        scannedRestaurantId ||
          match.restaurantId ||
          match.restaurant_id ||
          restaurantId ||
          "1",
      );
      setPendingOrderMeta({
        orderType: "dinein",
        tableNo: tableNum,
      });
      await startDineInSession({
        tableId: match.id,
        tableNumber: tableNum,
        restaurantId: matchedRestaurantId,
        restaurantName: activeRestaurantName,
      });

      if (match?.current_order_id || match?.active?.orderId) {
        setLiveOrderTracking(
          String(match.current_order_id || match.active.orderId),
        );
      } else {
        setLiveOrderTracking(null);
      }

      setConnectedTable(tableNum);
      setScanState("success");
      router.replace("/menu");
    } catch (err) {
      console.error("Scan processing error:", err);
      setScanState("error");
      setTimeout(() => setScanState("idle"), 2500);
    } finally {
      setIsLoading(false);
    }
  };

  const onCameraScanned = (data: string) => {
    if (scanState === "success" || scanState === "scanning" || isLoading)
      return;
    setScanState("scanning");

    const raw = String(data || "").trim();
    let tableNum = NaN;
    let scannedRestaurantId: string | null = null;

    if (/^\d{1,3}$/.test(raw)) {
      tableNum = Number(raw);
    } else {
      const deep = raw.match(
        /^isurueats:\/\/table\/(\d{1,3})(?:\?restaurantId=([^&#]+))?$/i,
      );
      if (deep) {
        tableNum = Number(deep[1]);
        scannedRestaurantId = deep[2]
          ? decodeURIComponent(deep[2]).trim()
          : null;
      } else {
        try {
          const url = new URL(raw);
          const pathMatch = url.pathname.match(
            /\/qr\/table\/([^/]+)\/(\d{1,3})(?:[/?#]|$)/i,
          );
          if (pathMatch) {
            scannedRestaurantId = decodeURIComponent(pathMatch[1]).trim();
            tableNum = Number(pathMatch[2]);
          } else {
            const qp =
              url.searchParams.get("table") ||
              url.searchParams.get("tableNumber");
            const rid = url.searchParams.get("restaurantId");
            if (qp && /^\d{1,3}$/.test(qp)) {
              tableNum = Number(qp);
              scannedRestaurantId = rid ? rid.trim() : null;
            }
          }
        } catch {}

        // Admin panel QR encodes: "<restaurantUuid>:<tableNumber>:<uuid>" (see backend tables POST)
        const parts = raw.split(":");
        if (!Number.isFinite(tableNum) && parts.length >= 3) {
          const n = parseInt(parts[1], 10);
          if (Number.isFinite(n) && n >= 1) {
            tableNum = n;
            scannedRestaurantId = parts[0] ? String(parts[0]).trim() : null;
          }
        }
      }
    }

    processTableSelection(tableNum, scannedRestaurantId);
  };

  const handleJoinManual = () => {
    if (!tableInput.trim()) return;
    const tableNum = parseInt(tableInput);
    processTableSelection(tableNum);
  };

  const handleScanAgain = () => {
    setScanState("idle");
    setConnectedTable(null);
    setTableInput("");
    successAnim.setValue(0);
  };

  const handleProceed = () => {
    router.replace("/");
  };

  const isConnected = scanState === "success" && connectedTable !== null;

  const scanBoxScale = scanBoxAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.8, 1],
  });

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.screen}>
        <StatusBar
          translucent
          backgroundColor="transparent"
          barStyle="light-content"
        />

        <ScanHeader
          customerName={activeCustomerName}
          restaurantName={activeRestaurantName}
          onBack={() => router.back()}
          headerAnim={headerAnim}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {!isConnected ? (
            <>
              <Animated.View
                style={[
                  styles.scannerSection,
                  {
                    opacity: scanBoxAnim,
                    transform: [{ scale: scanBoxScale }],
                  },
                ]}
              >
                <View style={styles.scanStatusLabel}>
                  <View
                    style={[
                      styles.scanStatusDot,
                      {
                        backgroundColor:
                          scanState === "scanning" ? "#FF9800" : "#38ef7d",
                      },
                    ]}
                  />
                  <Text style={styles.scanStatusText}>
                    {scanState === "idle"
                      ? "Ready to Scan"
                      : scanState === "scanning"
                        ? "Processing..."
                        : "Scan Again"}
                  </Text>
                </View>

                <View style={styles.scannerBoxWrapper}>
                  <View style={styles.scannerBg} />
                  <QRScannerBox
                    scanState={scanState}
                    onScan={() => {}}
                    onCameraScanned={onCameraScanned}
                    cameraPermission={!!permission?.granted}
                    requestPermission={requestPermission}
                  />
                </View>

                <Text style={styles.scanInstruction}>
                  {!permission?.granted
                    ? "Enable camera to scan table QR codes"
                    : "Point camera at the QR code on your table"}
                </Text>
              </Animated.View>

              <ManualTableInput
                tableNumber={tableInput}
                onTableNumberChange={setTableInput}
                onJoin={handleJoinManual}
                isLoading={isLoading}
                manualAnim={manualAnim}
              />
              {tablesHint ? (
                <Text
                  style={{
                    fontSize: 12,
                    color: "#5C6BC0",
                    textAlign: "center",
                    marginTop: 8,
                    marginBottom: 4,
                    paddingHorizontal: 12,
                    lineHeight: 18,
                  }}
                >
                  {tablesHint}
                </Text>
              ) : null}

              <HowItWorksSection contentAnim={contentAnim} />
            </>
          ) : (
            <ConnectedTableCard
              tableNumber={connectedTable!}
              restaurantName={activeRestaurantName}
              onProceed={handleProceed}
              onScanAgain={handleScanAgain}
              successAnim={successAnim}
            />
          )}
          <View style={{ height: 110 }} />
        </ScrollView>
        {!keyboardVisible && <FooterNav />}
      </View>
    </KeyboardAvoidingView>
  );
}

// ─── STYLES ───
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F6FA" },
  headerWrapper: { zIndex: 10 },
  headerGradient: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    overflow: "hidden",
  },
  headerCurve: {
    position: "absolute",
    bottom: -1,
    left: 0,
    right: 0,
    height: 28,
    backgroundColor: "#F5F6FA",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  headerGreenBlob: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "rgba(212,175,55,0.12)",
    bottom: -40,
    right: -40,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    marginBottom: 16,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  headerCenter: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: -1,
  },
  headerLogo: {
    fontFamily: "Inter_800ExtraBold",
    fontSize: 18,
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },
  backBtn: { width: 40, height: 40, borderRadius: 12, overflow: "hidden" },
  backBtnInner: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
  },
  profileArea: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  profileAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.25)",
  },
  profileInitial: { fontSize: 17, fontWeight: "800", color: "#FFFFFF" },
  profileNameArea: { flex: 1 },
  greetingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginBottom: 1,
  },
  greetingIcon: { fontSize: 11 },
  greetingText: { fontSize: 11, color: "rgba(255,255,255,0.75)" },
  profileName: {
    fontSize: 15,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  headerRight: { alignItems: "flex-end", gap: 8 },
  dineInBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  dineInBadgeEmoji: { fontSize: 13 },
  dineInBadgeText: { fontSize: 12, fontWeight: "700", color: "#FFFFFF" },
  heroSection: { alignItems: "center", paddingTop: 4, paddingBottom: 4 },
  heroIconWrapper: { marginBottom: 16 },
  heroIconOuter: {
    width: 90,
    height: 90,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(212,175,55,0.12)",
  },
  heroIconInner: {
    width: 70,
    height: 70,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#5A371F",
    shadowColor: "#D4AF37",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.3,
    marginBottom: 8,
    textAlign: "center",
  },
  heroSubtitle: {
    fontSize: 13,
    color: "rgba(255,255,255,0.7)",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  heroStepsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 4,
  },
  heroStep: { flexDirection: "row", alignItems: "center", flex: 1, gap: 6 },
  heroStepNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(212,175,55,0.25)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#D4AF37",
  },
  heroStepNumText: { fontSize: 12, fontWeight: "800", color: "#D4AF37" },
  heroStepText: {
    fontSize: 10,
    fontWeight: "600",
    color: "rgba(255,255,255,0.85)",
    textAlign: "center",
  },
  heroStepArrow: { paddingBottom: 0 },
  scroll: { flex: 1, marginTop: -16 },
  scrollContent: { paddingTop: 24, paddingHorizontal: 16 },
  scannerSection: { alignItems: "center", marginBottom: 8 },
  scanStatusLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
  },
  scanStatusDot: { width: 10, height: 10, borderRadius: 5 },
  scanStatusText: { fontSize: 15, fontWeight: "700", color: "#212121" },
  scannerBoxWrapper: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    position: "relative",
  },
  scannerBg: {
    position: "absolute",
    width: SCREEN_WIDTH * 0.68 + 60,
    height: SCREEN_WIDTH * 0.68 + 60,
    borderRadius: 20,
    backgroundColor: "#1A1A2E",
    opacity: 0.08,
  },
  scanInstruction: {
    fontSize: 13,
    color: "#9E9E9E",
    textAlign: "center",
    fontStyle: "italic",
  },
  qrBoxWrapper: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  qrBox: {
    width: "100%",
    height: "100%",
    borderRadius: 16,
    overflow: "hidden",
    position: "relative",
  },
  cameraPlaceholder: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#1A1A2E",
    alignItems: "center",
    justifyContent: "center",
  },
  scanSuccessOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  scanSuccessGrad: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  scanSuccessText: { fontSize: 20, fontWeight: "800", color: "#FFFFFF" },
  scanLine: { position: "absolute", left: 10, right: 10, height: 3 },
  scanLineGrad: { flex: 1, height: 3, borderRadius: 2 },
  cornerBracket: {
    position: "absolute",
    width: 28,
    height: 28,
    borderWidth: 4,
  },
  cornerTL: {
    top: -3,
    left: -3,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 8,
  },
  cornerTR: {
    top: -3,
    right: -3,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 8,
  },
  cornerBL: {
    bottom: -3,
    left: -3,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 8,
  },
  cornerBR: {
    bottom: -3,
    right: -3,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 8,
  },
  tapToScanBtn: {
    position: "absolute",
    bottom: 16,
    alignSelf: "center",
    borderRadius: 12,
    overflow: "hidden",
  },
  tapToScanGrad: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  tapToScanText: { fontSize: 14, fontWeight: "700", color: "#FFFFFF" },
  manualSection: { marginBottom: 24 },
  manualDivider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  manualDividerLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: "#E8E8E8",
    borderRadius: 1,
  },
  manualDividerBadge: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    backgroundColor: "#F5F5F5",
    borderRadius: 20,
  },
  manualDividerText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#9E9E9E",
    letterSpacing: 0.5,
  },
  manualCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  manualCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  manualCardIconBox: { borderRadius: 14, overflow: "hidden" },
  manualCardIconGrad: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  manualCardTitle: { fontSize: 15, fontWeight: "700", color: "#212121" },
  manualCardSubtitle: { fontSize: 12, color: "#9E9E9E", marginTop: 2 },
  manualInputRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  manualInputWrapper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: "transparent",
    gap: 10,
    height: 50,
  },
  manualInputFocused: { borderColor: "#11998e", backgroundColor: "#FFFFFF" },
  manualInput: { flex: 1, fontSize: 18, fontWeight: "700", color: "#212121" },
  manualJoinBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 20,
    height: 50,
    borderRadius: 14,
  },
  manualJoinText: { fontSize: 15, fontWeight: "700", color: "#FFFFFF" },
  connectedCard: {
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#11998e",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
    marginBottom: 20,
  },
  connectedCardTop: { padding: 20, overflow: "hidden" },
  connectedBgCircle1: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "rgba(56,239,125,0.06)",
    top: -40,
    right: -40,
  },
  connectedBgCircle2: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(17,153,142,0.05)",
    bottom: -20,
    left: 60,
  },
  connectedStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
  },
  connectedDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#38ef7d",
  },
  connectedStatusText: { fontSize: 13, fontWeight: "700", color: "#38ef7d" },
  connectedTableRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 20,
  },
  connectedTableBadge: {
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#11998e",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  connectedTableGrad: {
    width: 84,
    height: 84,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  connectedTableWord: {
    fontSize: 9,
    fontWeight: "800",
    color: "rgba(255,255,255,0.75)",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  connectedTableNum: {
    fontSize: 38,
    fontWeight: "800",
    color: "#FFFFFF",
    lineHeight: 44,
  },
  connectedTableInfo: { flex: 1 },
  connectedRestaurantName: {
    fontSize: 17,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  connectedTableSubtitle: {
    fontSize: 13,
    color: "rgba(255,255,255,0.65)",
    marginBottom: 8,
  },
  connectedReadyRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  connectedReadyDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#4CAF50",
  },
  connectedReadyText: { fontSize: 12, fontWeight: "600", color: "#4CAF50" },
  connectedFeatures: { gap: 10 },
  connectedFeatureRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  connectedFeatureEmoji: { fontSize: 18 },
  connectedFeatureText: {
    fontSize: 13,
    color: "rgba(255,255,255,0.75)",
    fontWeight: "500",
  },
  connectedActions: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    backgroundColor: "#FFFFFF",
  },
  connectedScanAgainBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#11998e",
    backgroundColor: "#E0F7FA",
  },
  connectedScanAgainText: { fontSize: 13, fontWeight: "700", color: "#11998e" },
  connectedProceedBtnWrapper: { flex: 1, borderRadius: 14, overflow: "hidden" },
  connectedProceedBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
  },
  connectedProceedIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
  },
  connectedProceedText: { fontSize: 15, fontWeight: "700", color: "#FFFFFF" },
  howItWorksSection: { marginBottom: 20 },
  howItWorksHeader: { alignItems: "flex-start", marginBottom: 12 },
  howItWorksHeaderBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#1A2F4F",
  },
  howItWorksHeaderBadgeText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  howItWorksCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  howItWorksStep: { flexDirection: "row", alignItems: "flex-start", gap: 16 },
  howItWorksStepNumGrad: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  howItWorksStepNumText: { fontSize: 13, fontWeight: "800", color: "#FFFFFF" },
  howItWorksConnector: {
    width: 2,
    height: 28,
    backgroundColor: "#F1E0A8",
    marginTop: 4,
    borderRadius: 1,
  },
  howItWorksStepContent: {
    flex: 1,
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  howItWorksStepIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  howItWorksStepText: { flex: 1 },
  howItWorksStepTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#212121",
    marginBottom: 4,
  },
  howItWorksStepDesc: { fontSize: 12, color: "#9E9E9E", lineHeight: 18 },
  howItWorksStepGap: { height: 16 },
});
