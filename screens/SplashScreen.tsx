import { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";

const { width, height } = Dimensions.get("window");

// ─── Floating Blob ───────────────────────────────────────────
function FloatingBlob({
  size,
  x,
  y,
  opacity,
  delay,
  duration,
}: {
  size: number;
  x: number;
  y: number;
  opacity: number;
  delay: number;
  duration: number;
}) {
  const floatY = useRef(new Animated.Value(0)).current;
  const floatX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(floatY, {
            toValue: -20,
            duration: duration,
            delay,
            useNativeDriver: true,
          }),
          Animated.timing(floatX, {
            toValue: 8,
            duration: duration,
            delay,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(floatY, {
            toValue: 0,
            duration: duration,
            useNativeDriver: true,
          }),
          Animated.timing(floatX, {
            toValue: 0,
            duration: duration,
            useNativeDriver: true,
          }),
        ]),
      ])
    ).start();
  }, []);

  return (
    <Animated.View
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: `rgba(255,255,255,${opacity})`,
        transform: [{ translateY: floatY }, { translateX: floatX }],
      }}
    />
  );
}

// ─── Animated Loading Dots ────────────────────────────────────
function LoadingDots() {
  const dots = [
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
  ];

  useEffect(() => {
    const animations = dots.map((dot, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(dot, {
            toValue: 1,
            duration: 350,
            delay: i * 120,
            useNativeDriver: true,
          }),
          Animated.timing(dot, {
            toValue: 0.3,
            duration: 350,
            useNativeDriver: true,
          }),
        ])
      )
    );
    animations.forEach((a) => a.start());
  }, []);

  return (
    <View style={styles.dotsRow}>
      {dots.map((dot, i) => (
        <Animated.View
          key={i}
          style={[
            styles.dot,
            {
              opacity: dot,
              transform: [
                {
                  scale: dot.interpolate({
                    inputRange: [0.3, 1],
                    outputRange: [0.7, 1.2],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

export default function SplashScreen() {
  // ─── Animation values ─────────────────────────────────────
  const logoScale   = useRef(new Animated.Value(0.4)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoRotate  = useRef(new Animated.Value(-0.1)).current;

  const nameTranslateY = useRef(new Animated.Value(40)).current;
  const nameOpacity    = useRef(new Animated.Value(0)).current;

  const taglineOpacity  = useRef(new Animated.Value(0)).current;
  const dotsOpacity     = useRef(new Animated.Value(0)).current;
  const bottomOpacity   = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // 1️⃣ Logo elastic bounce scale + fade (0ms)
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1.0,
        useNativeDriver: true,
        speed: 4,
        bounciness: 16,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(logoRotate, {
        toValue: 0,
        duration: 700,
        useNativeDriver: true,
      }),
    ]).start();

    // 2️⃣ App name — slide up + fade (delay 350ms)
    Animated.parallel([
      Animated.timing(nameTranslateY, {
        toValue: 0,
        duration: 600,
        delay: 350,
        useNativeDriver: true,
      }),
      Animated.timing(nameOpacity, {
        toValue: 1,
        duration: 600,
        delay: 350,
        useNativeDriver: true,
      }),
    ]).start();

    // 3️⃣ Tagline — fade in (delay 550ms)
    Animated.timing(taglineOpacity, {
      toValue: 1,
      duration: 700,
      delay: 550,
      useNativeDriver: true,
    }).start();

    // 4️⃣ Loading dots — fade in (delay 700ms)
    Animated.timing(dotsOpacity, {
      toValue: 1,
      duration: 500,
      delay: 700,
      useNativeDriver: true,
    }).start();

    // 5️⃣ Bottom text — fade in (delay 800ms)
    Animated.timing(bottomOpacity, {
      toValue: 1,
      duration: 600,
      delay: 800,
      useNativeDriver: true,
    }).start();
  }, []);

  const spin = logoRotate.interpolate({
    inputRange: [-0.1, 0],
    outputRange: ["-10deg", "0deg"],
  });

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* ─── Animated Gradient Background ─── */}
      <LinearGradient
        colors={["#3B2514", "#5A371F", "#D4AF37"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />

      {/* ─── Floating Blob Background Elements (Subtle Dark Mode) ─── */}
      <FloatingBlob size={250} x={-80} y={-80} opacity={0.03} delay={0}    duration={6000} />
      <FloatingBlob size={180} x={width - 120} y={60}  opacity={0.02} delay={1000} duration={7000} />
      <FloatingBlob size={150} x={width * 0.3} y={height * 0.7} opacity={0.03} delay={800}  duration={5500} />

      {/* ─── Center Content ─── */}
      <View style={styles.center}>

        {/* 1. Logo Container with Icon */}
        <Animated.View
          style={[
            styles.logoContainer,
            {
              opacity: logoOpacity,
              transform: [{ scale: logoScale }, { rotate: spin }],
              borderRadius: 20, // Square box with rounded corners
              borderWidth: 2,
              borderColor: "#D4AF37",
              backgroundColor: "rgba(59, 37, 20, 0.3)",
            },
          ]}
        >
          <Image 
            source={require("../assets/images/logorest.png")} 
            style={styles.logoImage} 
            contentFit="contain" 
          />
        </Animated.View>

        {/* 2. App Name */}
        <Animated.Text
          style={[
            styles.appName,
            {
              opacity: nameOpacity,
              transform: [{ translateY: nameTranslateY }],
            },
          ]}
        >
          Grand Oceanpark
        </Animated.Text>
        
        <Animated.Text
          style={[
            styles.appSubName,
            {
              opacity: nameOpacity,
              transform: [{ translateY: nameTranslateY }],
            },
          ]}
        >
          — C A F E —
        </Animated.Text>

        {/* 3. Tagline */}
        <Animated.Text style={[styles.tagline, { opacity: taglineOpacity }]}>
          Taste the Difference ✨
        </Animated.Text>

        {/* 4. Loading Dots */}
        <Animated.View style={[styles.dotsWrap, { opacity: dotsOpacity }]}>
          <LoadingDots />
        </Animated.View>
      </View>

      {/* ─── Bottom Credit ─── */}
      <Animated.View style={[styles.bottomWrap, { opacity: bottomOpacity }]}>
        <View style={styles.bottomDivider} />
        <Text style={styles.bottomText}>Premium Multi-Tenant Food Experience</Text>
        <Text style={styles.bottomVersion}>v2.0</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#3B2514",
  },

  /* ── Center Block ── */
  center: {
    alignItems: "center",
    justifyContent: "center",
  },

  /* ── Logo ── */
  logoContainer: {
    width: 160,
    height: 160,
    borderRadius: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#3B2514",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.8,
    shadowRadius: 40,
    elevation: 30,
    borderWidth: 4,
    borderColor: "#FFFFFF",
    overflow: "hidden",
  },
  logoImage: {
    width: "100%",
    height: "100%",
  },
  logoRing: {
    position: "absolute",
    width: 172,
    height: 172,
    borderRadius: 50,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },

  /* ── App Name ── */
  appName: {
    marginTop: 36,
    fontSize: 30,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 0.5,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  appSubName: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "600",
    color: "#E2E8F0",
    letterSpacing: 6,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },

  /* ── Tagline ── */
  tagline: {
    marginTop: 20,
    fontSize: 16,
    fontWeight: "500",
    color: "rgba(255,255,255,0.8)",
    letterSpacing: 0.5,
  },

  /* ── Loading Dots ── */
  dotsWrap: {
    marginTop: 64,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: "rgba(255,255,255,0.9)",
  },

  /* ── Bottom ── */
  bottomWrap: {
    position: "absolute",
    bottom: 40,
    alignItems: "center",
    gap: 8,
  },
  bottomDivider: {
    width: 48,
    height: 2,
    borderRadius: 1,
    backgroundColor: "rgba(255,255,255,0.3)",
    marginBottom: 4,
  },
  bottomText: {
    fontSize: 12,
    color: "rgba(255,255,255,0.6)",
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  bottomVersion: {
    fontSize: 11,
    color: "rgba(255,255,255,0.4)",
    fontWeight: "700",
    letterSpacing: 1,
  },
});
