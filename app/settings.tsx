import FooterNav from "@/components/FooterNav";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState({
    pushNotifications: true,
    orderUpdates: true,
    promotions: false,
    darkMode: false,
    biometric: true,
    locationServices: true,
  });

  const toggleSetting = (key: keyof typeof settings) => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#1E293B" />
        </Pressable>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Notifications Section */}
        <Animated.View entering={FadeInDown.duration(500).delay(100)}>
          <Text style={styles.sectionTitle}>Notifications</Text>
          <View style={styles.settingsCard}>
            <SettingToggle
              icon="notifications"
              iconColor="#6366F1"
              label="Push Notifications"
              subtitle="Receive push notifications"
              value={settings.pushNotifications}
              onToggle={() => toggleSetting("pushNotifications")}
            />
            <SettingToggle
              icon="receipt"
              iconColor="#10B981"
              label="Order Updates"
              subtitle="Get notified about order status"
              value={settings.orderUpdates}
              onToggle={() => toggleSetting("orderUpdates")}
            />
            <SettingToggle
              icon="pricetag"
              iconColor="#F59E0B"
              label="Promotions"
              subtitle="Receive offers and deals"
              value={settings.promotions}
              onToggle={() => toggleSetting("promotions")}
              isLast
            />
          </View>
        </Animated.View>

        {/* Appearance Section */}
        <Animated.View entering={FadeInDown.duration(500).delay(200)}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <View style={styles.settingsCard}>
            <SettingToggle
              icon="moon"
              iconColor="#8B5CF6"
              label="Dark Mode"
              subtitle="Use dark theme"
              value={settings.darkMode}
              onToggle={() => toggleSetting("darkMode")}
              isLast
            />
          </View>
        </Animated.View>

        {/* Security Section */}
        <Animated.View entering={FadeInDown.duration(500).delay(300)}>
          <Text style={styles.sectionTitle}>Security</Text>
          <View style={styles.settingsCard}>
            <SettingToggle
              icon="finger-print"
              iconColor="#EC4899"
              label="Biometric Login"
              subtitle="Use fingerprint or face ID"
              value={settings.biometric}
              onToggle={() => toggleSetting("biometric")}
            />
            <SettingItem
              icon="lock-closed"
              iconColor="#3B82F6"
              label="Change Password"
              subtitle="Update your password"
              onPress={() => {}}
            />
            <SettingItem
              icon="key"
              iconColor="#14B8A6"
              label="Two-Factor Auth"
              subtitle="Add extra security"
              onPress={() => {}}
              isLast
            />
          </View>
        </Animated.View>

        {/* Privacy Section */}
        <Animated.View entering={FadeInDown.duration(500).delay(400)}>
          <Text style={styles.sectionTitle}>Privacy</Text>
          <View style={styles.settingsCard}>
            <SettingToggle
              icon="location"
              iconColor="#EF4444"
              label="Location Services"
              subtitle="Allow location access"
              value={settings.locationServices}
              onToggle={() => toggleSetting("locationServices")}
            />
            <SettingItem
              icon="shield-checkmark"
              iconColor="#64748B"
              label="Privacy Policy"
              subtitle="Read our privacy policy"
              onPress={() => {}}
            />
            <SettingItem
              icon="document-text"
              iconColor="#78716C"
              label="Terms of Service"
              subtitle="Read terms and conditions"
              onPress={() => {}}
              isLast
            />
          </View>
        </Animated.View>

        {/* Data Section */}
        <Animated.View entering={FadeInDown.duration(500).delay(500)}>
          <Text style={styles.sectionTitle}>Data</Text>
          <View style={styles.settingsCard}>
            <SettingItem
              icon="cloud-download"
              iconColor="#0EA5E9"
              label="Download My Data"
              subtitle="Get a copy of your data"
              onPress={() => {}}
            />
            <SettingItem
              icon="trash"
              iconColor="#EF4444"
              label="Clear Cache"
              subtitle="Free up storage space"
              onPress={() => {}}
              isLast
            />
          </View>
        </Animated.View>

        {/* App Info */}
        <Animated.View
          entering={FadeInDown.duration(500).delay(600)}
          style={styles.appInfo}
        >
          <View style={styles.appLogo}>
            <Ionicons name="restaurant" size={32} color="#FF6B35" />
          </View>
          <Text style={styles.appName}>Food Delivery App</Text>
          <Text style={styles.appVersion}>Version 1.0.0 (Build 100)</Text>
          <Text style={styles.copyright}>© 2024 All rights reserved</Text>
        </Animated.View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <FooterNav />
    </View>
  );
}

function SettingToggle({
  icon,
  iconColor,
  label,
  subtitle,
  value,
  onToggle,
  isLast,
}: {
  icon: string;
  iconColor: string;
  label: string;
  subtitle: string;
  value: boolean;
  onToggle: () => void;
  isLast?: boolean;
}) {
  return (
    <View style={[styles.settingItem, !isLast && styles.settingItemBorder]}>
      <View style={[styles.settingIcon, { backgroundColor: `${iconColor}15` }]}>
        <Ionicons name={icon as any} size={22} color={iconColor} />
      </View>
      <View style={styles.settingContent}>
        <Text style={styles.settingLabel}>{label}</Text>
        <Text style={styles.settingSubtitle}>{subtitle}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: "#E2E8F0", true: "#FED7AA" }}
        thumbColor={value ? "#FF6B35" : "#94A3B8"}
      />
    </View>
  );
}

function SettingItem({
  icon,
  iconColor,
  label,
  subtitle,
  onPress,
  isLast,
}: {
  icon: string;
  iconColor: string;
  label: string;
  subtitle: string;
  onPress: () => void;
  isLast?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.settingItem,
        !isLast && styles.settingItemBorder,
        pressed && styles.settingItemPressed,
      ]}
      onPress={onPress}
    >
      <View style={[styles.settingIcon, { backgroundColor: `${iconColor}15` }]}>
        <Ionicons name={icon as any} size={22} color={iconColor} />
      </View>
      <View style={styles.settingContent}>
        <Text style={styles.settingLabel}>{label}</Text>
        <Text style={styles.settingSubtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#64748B",
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1E293B",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },

  // Section
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#94A3B8",
    marginBottom: 12,
    marginLeft: 4,
    marginTop: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  settingsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 16,
    shadowColor: "#64748B",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  settingItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  settingItemPressed: {
    backgroundColor: "#F8FAFC",
  },
  settingIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  settingContent: {
    flex: 1,
    marginLeft: 14,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1E293B",
  },
  settingSubtitle: {
    fontSize: 13,
    color: "#94A3B8",
    marginTop: 2,
  },

  // App Info
  appInfo: {
    alignItems: "center",
    paddingVertical: 32,
  },
  appLogo: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: "#FFF5F0",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  appName: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E293B",
    marginBottom: 4,
  },
  appVersion: {
    fontSize: 14,
    color: "#64748B",
    marginBottom: 8,
  },
  copyright: {
    fontSize: 12,
    color: "#CBD5E1",
  },
});
