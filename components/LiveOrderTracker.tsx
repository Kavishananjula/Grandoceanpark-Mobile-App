import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import { Dimensions, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useCart } from "../context/CartContext";

const { width } = Dimensions.get("window");

export default function LiveOrderTracker() {
  const { orderStatus, lastOrder, clearLastOrderTracking } = useCart();

  // Don't show tracker for initial "pending" — wait for kitchen to respond
  // Also don't show if no status
  if (!orderStatus || orderStatus === "pending" || orderStatus === "placed") {
    return null;
  }

  const isCompleted = orderStatus === "completed" || orderStatus === "delivered";
  const isCancelled = orderStatus === "cancelled" || orderStatus === "rejected";
  
  let msg = "Processing your order...";
  let sub = "We have received your order and are checking details.";
  let ico: keyof typeof MaterialCommunityIcons.glyphMap = "clock-outline";
  let col = "#D97706";

  if (orderStatus === "accepted") {
    msg = "Order Accepted";
    sub = "Kitchen is preparing your food.";
    ico = "chef-hat";
    col = "#10B981";
  } else if (orderStatus === "ready") {
    msg = "Order Ready";
    sub = "Your order is ready at the counter.";
    ico = "check-decagram";
    col = "#8B5CF6";
  } else if (isCompleted) {
    msg = "Completed";
    sub = "Enjoy your meal!";
    ico = "check-circle";
    col = "#10B981";
  } else if (isCancelled) {
    msg = "Cancelled";
    sub = "Your order was cancelled.";
    ico = "close-circle";
    col = "#EF4444";
  }

  return (
    <Animated.View
      entering={FadeInUp.duration(500).springify()}
      exiting={FadeOutUp.duration(400)}
      style={styles.trackerContainer}
    >
      <View style={styles.trackerInner}>
        <View style={styles.trackerHeader}>
          <View style={[styles.trackerIcon, { backgroundColor: `${col}15` }]}>
            <MaterialCommunityIcons name={ico} size={28} color={col} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.trackerLabel, { color: col }]}>{msg}</Text>
            <Text style={styles.trackerStatus}>{sub}</Text>
          </View>
        </View>
        <Pressable
          onPress={() => clearLastOrderTracking()}
          style={styles.trackerClose}
        >
          <MaterialCommunityIcons name="close" size={20} color="#64748B" />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  trackerContainer: {
    marginHorizontal: 16,
    marginBottom: 16,
  },
  trackerInner: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  trackerHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingRight: 24,
  },
  trackerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  trackerLabel: {
    fontSize: 16,
    fontWeight: "800",
  },
  trackerStatus: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 2,
    fontWeight: "500",
  },
  trackerClose: {
    position: "absolute",
    top: 12,
    right: 12,
    padding: 8,
  },
});
