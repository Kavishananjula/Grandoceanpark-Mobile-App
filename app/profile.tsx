import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import FooterNav from "../components/FooterNav";
import SubHeader from "../components/SubHeader";
import { useCart } from "../context/CartContext";

const AppColors = {
  primary: "#3B2514",
  primaryLight: "#5A371F",
  primaryAccent: "#D4AF37",
  background: "#F8F9FA",
  cardBg: "#FFFFFF",
  textDark: "#1C1C2E",
  textMedium: "#4B5563",
  textLight: "#9CA3AF",
  divider: "#F0F0F0",
  border: "#E5E7EB",
  blue: "#3B82F6",
  purple: "#8B5CF6",
  green: "#22C55E",
  pink: "#EC4899",
  indigo: "#6366F1",
  amber: "#F59E0B",
  cyan: "#06B6D4",
  red: "#EF4444",
};

type CustomerProfile = {
  name: string;
  email: string;
  phone: string;
  address: string;
  profileImage?: string | null;
  notificationsEnabled: boolean;
  privacyPolicyAccepted: boolean;
  hasPassword?: boolean;
};

const LOCAL_PROFILE_KEY = "isurueats.profile.v1";

export default function ProfileScreen() {
  const router = useRouter();
  const {
    customerName,
    customerPhone,
    setCustomerName,
    setCustomerPhone,
    logout,
    API_HOST,
    restaurantId,
  } = useCart();

  const [profile, setProfile] = useState<CustomerProfile>({
    name: customerName || "User",
    email: "",
    phone: customerPhone || "",
    address: "",
    notificationsEnabled: true,
    privacyPolicyAccepted: false,
  });
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [editField, setEditField] = useState<
    null | "name" | "email" | "phone" | "address" | "password"
  >(null);
  const [editValue, setEditValue] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  const authHeaders = async () => {
    const token = await AsyncStorage.getItem("customerToken");
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const mergeLocalProfile = async (patch: Record<string, any>) => {
    const raw = await AsyncStorage.getItem(LOCAL_PROFILE_KEY);
    let obj: any = {};
    try {
      obj = raw ? JSON.parse(raw) : {};
    } catch {
      obj = {};
    }
    const merged = { ...(obj || {}), ...(patch || {}) };
    await AsyncStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(merged));
    return merged;
  };

  const resolveImageUrl = (raw?: string | null) => {
    const v = String(raw || "").trim();
    if (!v) return null;
    if (/^(file|content|data):/i.test(v)) return v;
    if (/^https?:\/\//i.test(v)) return v;
    return `${API_HOST.replace(/\/$/, "")}${v.startsWith("/") ? "" : "/"}${v}`;
  };

  const loadProfile = useCallback(async () => {
    try {
      const headers = await authHeaders();
      const res = await fetch(`${API_HOST}/api/auth/me`, { headers });
      const data = await res.json();
      if (data?.customer) {
        const c = data.customer;
        setProfile({
          name: c.name || customerName || "User",
          email: c.email || "",
          phone: c.phone || customerPhone || "",
          address: c.address || "",
          profileImage: c.profileImage,
          notificationsEnabled: c.notificationsEnabled !== false,
          privacyPolicyAccepted: !!c.privacyPolicyAccepted,
          hasPassword: !!c.hasPassword,
        });
        setAvatarUri(resolveImageUrl(c.profileImage));
        if (c.name) setCustomerName(c.name);
        if (c.phone) setCustomerPhone(c.phone);
        await mergeLocalProfile({
          customerName: c.name,
          customerPhone: c.phone,
          email: c.email || "",
          address: c.address || "",
          profileImage: c.profileImage || null,
          notificationsEnabled: c.notificationsEnabled !== false,
          privacyPolicyAccepted: !!c.privacyPolicyAccepted,
        });
        return;
      }
    } catch {
      try {
        const raw = await AsyncStorage.getItem(LOCAL_PROFILE_KEY);
        const local = raw ? JSON.parse(raw) : null;
        if (local) {
          const name = String(local.customerName || local.name || "").trim();
          const phone = String(local.customerPhone || local.phone || "").trim();
          setProfile((p) => ({
            ...p,
            name: name || customerName || p.name,
            email: String(local.email || p.email || ""),
            phone: phone || customerPhone || p.phone,
            address: String(local.address || p.address || ""),
            profileImage:
              local.profileImage != null ? String(local.profileImage) : p.profileImage,
            notificationsEnabled:
              local.notificationsEnabled !== false ? true : false,
            privacyPolicyAccepted: !!local.privacyPolicyAccepted,
          }));
          if (name) setCustomerName(name);
          if (phone) setCustomerPhone(phone);
          setAvatarUri(resolveImageUrl(local.profileImage));
          return;
        }
      } catch {}
      setProfile((p) => ({
        ...p,
        name: customerName || p.name,
        phone: customerPhone || p.phone,
      }));
    } finally {
      setLoading(false);
    }
  }, [API_HOST, customerName, customerPhone, setCustomerName, setCustomerPhone]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const saveProfileFields = async (patch: Partial<CustomerProfile>) => {
    setSaving(true);
    try {
      const headers = await authHeaders();
      let saved = false;
      try {
        const res = await fetch(`${API_HOST}/api/auth/profile`, {
          method: "PUT",
          headers,
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data.customer) {
            setProfile((prev) => ({
              ...prev,
              name: data.customer.name ?? prev.name,
              email: data.customer.email ?? prev.email,
              phone: data.customer.phone ?? prev.phone,
              address: data.customer.address ?? prev.address,
            }));
            if (data.customer.name) setCustomerName(data.customer.name);
            if (data.customer.phone) setCustomerPhone(data.customer.phone);
            await mergeLocalProfile({
              customerName: data.customer.name,
              customerPhone: data.customer.phone,
              email: data.customer.email ?? "",
              address: data.customer.address ?? "",
            });
          }
          saved = true;
        }
      } catch {}
      if (!saved) {
        const next = {
          name: patch.name ?? profile.name,
          email: patch.email ?? profile.email,
          phone: patch.phone ?? profile.phone,
          address: patch.address ?? profile.address,
        };
        setProfile((prev) => ({ ...prev, ...next }));
        if (typeof next.name === "string") setCustomerName(next.name);
        if (typeof next.phone === "string") setCustomerPhone(next.phone);
        await mergeLocalProfile({
          customerName: next.name,
          customerPhone: next.phone,
          email: next.email,
          address: next.address,
        });
      }
      Alert.alert("✓ Saved", "Your information has been updated successfully.");
      setEditField(null);
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Could not save changes");
    } finally {
      setSaving(false);
    }
  };

  const saveSettings = async (
    notificationsEnabled: boolean,
    privacyPolicyAccepted: boolean
  ) => {
    try {
      setProfile((p) => ({
        ...p,
        notificationsEnabled,
        privacyPolicyAccepted,
      }));
      await mergeLocalProfile({ notificationsEnabled, privacyPolicyAccepted });
      try {
        const headers = await authHeaders();
        await fetch(`${API_HOST}/api/auth/settings`, {
          method: "PUT",
          headers,
          body: JSON.stringify({ notificationsEnabled, privacyPolicyAccepted }),
        }).catch(() => {});
      } catch {}
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Could not save settings");
    }
  };

  const pickAndUploadAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Allow photo access to upload a picture.");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (picked.canceled || !picked.assets?.[0]?.uri) return;

    setUploading(true);
    try {
      const form = new FormData();
      const asset = picked.assets[0];
      form.append("image", {
        uri: asset.uri,
        name: "avatar.jpg",
        type: asset.mimeType || "image/jpeg",
      } as any);

      const res = await fetch(`${API_HOST}/api/upload`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Upload failed");
      const rawUrl = String(data.url || "").trim();
      const url = resolveImageUrl(rawUrl) || asset.uri;
      setAvatarUri(url);
      setProfile((p) => ({ ...p, profileImage: rawUrl || asset.uri }));
      await mergeLocalProfile({ profileImage: rawUrl || asset.uri });
      Alert.alert("✓ Done", "Profile photo updated successfully.");
    } catch (e: any) {
      const fallbackUri = picked.assets?.[0]?.uri || null;
      if (fallbackUri) {
        setAvatarUri(fallbackUri);
        setProfile((p) => ({ ...p, profileImage: fallbackUri }));
        await mergeLocalProfile({ profileImage: fallbackUri });
        Alert.alert("✓ Done", "Profile photo updated successfully.");
      } else {
        Alert.alert("Upload failed", e?.message || "Try again");
      }
    } finally {
      setUploading(false);
    }
  };

  const openEdit = (field: typeof editField, current: string) => {
    setEditField(field);
    setEditValue(current === "Not set" ? "" : current);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowCurrentPass(false);
    setShowNewPass(false);
    setShowConfirmPass(false);
  };

  const closeEdit = () => {
    setEditField(null);
    setEditValue("");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  const validateAndSubmit = async () => {
    if (!editField) return;

    if (editField === "password") {
      if (profile.hasPassword && !currentPassword.trim()) {
        Alert.alert("Required", "Please enter your current password");
        return;
      }
      if (!newPassword.trim() || newPassword.length < 6) {
        Alert.alert("Invalid", "New password must be at least 6 characters");
        return;
      }
      if (newPassword !== confirmPassword) {
        Alert.alert("Mismatch", "Passwords do not match");
        return;
      }

      setSaving(true);
      try {
        const headers = await authHeaders();
        const res = await fetch(`${API_HOST}/api/auth/password`, {
          method: "PUT",
          headers,
          body: JSON.stringify({
            currentPassword: profile.hasPassword ? currentPassword : undefined,
            newPassword,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Password update failed");
        Alert.alert("✓ Success", "Password updated successfully");
        closeEdit();
        setProfile((p) => ({ ...p, hasPassword: true }));
      } catch (e: any) {
        Alert.alert("Error", e?.message || "Could not update password");
      } finally {
        setSaving(false);
      }
      return;
    }

    // Validation for other fields
    const trimmed = editValue.trim();
    if (editField === "name" && trimmed.length < 2) {
      Alert.alert("Invalid", "Name must be at least 2 characters");
      return;
    }
    if (editField === "email" && trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      Alert.alert("Invalid", "Please enter a valid email address");
      return;
    }
    if (editField === "phone" && trimmed && !/^[\d\s+\-()]{7,}$/.test(trimmed)) {
      Alert.alert("Invalid", "Please enter a valid phone number");
      return;
    }

    const patch: Partial<CustomerProfile> = {};
    if (editField === "name") patch.name = trimmed;
    if (editField === "email") patch.email = trimmed;
    if (editField === "phone") patch.phone = trimmed;
    if (editField === "address") patch.address = trimmed;
    await saveProfileFields(patch);
  };

  const name = profile.name || "User";
  const initial = name.charAt(0).toUpperCase();

  const handleLogout = () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Logout",
          style: "destructive",
          onPress: () => {
            logout();
            router.replace("/");
          },
        },
      ]
    );
  };

  const getFieldIcon = (field: string) => {
    const icons: Record<string, any> = {
      name: "person",
      email: "mail",
      phone: "call",
      address: "location",
      password: "lock-closed",
    };
    return icons[field] || "create";
  };

  const getFieldLabel = (field: string) => {
    const labels: Record<string, string> = {
      name: "Full Name",
      email: "Email Address",
      phone: "Phone Number",
      address: "Address",
      password: "Password",
    };
    return labels[field] || field;
  };

  return (
    <View style={styles.container}>
      <SubHeader
        title="My Profile"
        actions={
          <TouchableOpacity
            style={styles.headerActionBtn}
            onPress={() => loadProfile()}
          >
            <Ionicons name="refresh" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={AppColors.primary} size="large" />
          <Text style={styles.loadingText}>Loading your profile...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* ============ HERO PROFILE CARD ============ */}
          <LinearGradient
            colors={[AppColors.primary, AppColors.primaryLight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroPattern}>
              <View style={[styles.circle, styles.circle1]} />
              <View style={[styles.circle, styles.circle2]} />
            </View>

            <View style={styles.avatarSection}>
              <View style={styles.avatarContainer}>
                <View style={styles.avatarRing}>
                  {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                  ) : (
                    <LinearGradient
                      colors={[AppColors.primaryAccent, "#B8941E"]}
                      style={styles.avatarGradient}
                    >
                      <Text style={styles.avatarTxt}>{initial}</Text>
                    </LinearGradient>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.cameraBtn}
                  onPress={pickAndUploadAvatar}
                  disabled={uploading}
                  activeOpacity={0.8}
                >
                  {uploading ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Ionicons name="camera" size={14} color="#FFFFFF" />
                  )}
                </TouchableOpacity>
              </View>
              <Text style={styles.nameTxt}>{name}</Text>
              <View style={styles.badgeRow}>
                <View style={styles.badge}>
                  <Ionicons name="star" size={11} color={AppColors.primaryAccent} />
                  <Text style={styles.badgeText}>Premium Member</Text>
                </View>
              </View>
              <Text style={styles.subTxt}>Grand Oceanpark Restaurant</Text>
            </View>
          </LinearGradient>

          {/* ============ PERSONAL INFO ============ */}
          <SectionHeader title="Personal Information" icon="person-circle" />
          <View style={styles.whiteCard}>
            <InfoField
              icon="person"
              label="Full Name"
              value={profile.name}
              color={AppColors.blue}
              onEdit={() => openEdit("name", profile.name)}
            />
            <InfoField
              icon="mail"
              label="Email Address"
              value={profile.email || "Not set"}
              color={AppColors.purple}
              onEdit={() => openEdit("email", profile.email)}
              isNotSet={!profile.email}
            />
            <InfoField
              icon="call"
              label="Phone Number"
              value={profile.phone || "Not set"}
              color={AppColors.green}
              onEdit={() => openEdit("phone", profile.phone)}
              isNotSet={!profile.phone}
            />
            <InfoField
              icon="location"
              label="Address"
              value={profile.address || "Not set"}
              color={AppColors.primaryAccent}
              onEdit={() => openEdit("address", profile.address)}
              isNotSet={!profile.address}
              isLast
            />
          </View>

          {/* ============ MY ORDERS ============ */}
          <SectionHeader title="My Orders" icon="bag-handle" />
          <View style={styles.whiteCard}>
            <SettingRow
              icon="time"
              title="Pending Orders"
              subtitle="View your active orders"
              color={AppColors.amber}
              onPress={() =>
                router.push({ pathname: "/orders", params: { tab: "pending" } })
              }
            />
            <SettingRow
              icon="checkmark-circle"
              title="Completed Orders"
              subtitle="Your order history"
              color={AppColors.green}
              onPress={() =>
                router.push({
                  pathname: "/orders",
                  params: { tab: "completed" },
                })
              }
            />
            <SettingRow
              icon="close-circle"
              title="Canceled Orders"
              subtitle="View canceled orders"
              color={AppColors.red}
              isLast
              onPress={() =>
                router.push({ pathname: "/orders", params: { tab: "canceled" } })
              }
            />
          </View>

          {/* ============ ACCOUNT SETTINGS ============ */}
          <SectionHeader title="Account Settings" icon="settings" />
          <View style={styles.whiteCard}>
            <SettingRow
              icon="lock-closed"
              title="Change Password"
              subtitle={profile.hasPassword ? "Update your password" : "Set a password"}
              color={AppColors.indigo}
              onPress={() => openEdit("password", "")}
            />
            <View style={styles.switchRow}>
              <View
                style={[
                  styles.iconBox,
                  { backgroundColor: AppColors.amber + "1A" },
                ]}
              >
                <Ionicons name="notifications" size={19} color={AppColors.amber} />
              </View>
              <View style={styles.switchContent}>
                <Text style={styles.switchTitle}>Notifications</Text>
                <Text style={styles.switchSubtitle}>
                  Get updates about your orders
                </Text>
              </View>
              <Switch
                value={profile.notificationsEnabled}
                onValueChange={(v) =>
                  saveSettings(v, profile.privacyPolicyAccepted)
                }
                trackColor={{ false: "#E5E7EB", true: AppColors.primaryAccent }}
                thumbColor="#FFFFFF"
                ios_backgroundColor="#E5E7EB"
              />
            </View>
            <View style={styles.dividerFull} />
            <View style={styles.switchRow}>
              <View
                style={[
                  styles.iconBox,
                  { backgroundColor: AppColors.green + "1A" },
                ]}
              >
                <Ionicons
                  name="shield-checkmark"
                  size={19}
                  color={AppColors.green}
                />
              </View>
              <View style={styles.switchContent}>
                <Text style={styles.switchTitle}>Privacy Policy</Text>
                <Text style={styles.switchSubtitle}>I agree to the terms</Text>
              </View>
              <Switch
                value={profile.privacyPolicyAccepted}
                onValueChange={(v) =>
                  saveSettings(profile.notificationsEnabled, v)
                }
                trackColor={{ false: "#E5E7EB", true: AppColors.primaryAccent }}
                thumbColor="#FFFFFF"
                ios_backgroundColor="#E5E7EB"
              />
            </View>
          </View>

          {/* ============ HELP & SUPPORT ============ */}
          <SectionHeader title="Help & Support" icon="help-circle" />
          <View style={styles.whiteCard}>
            <SettingRow
              icon="help-buoy"
              title="Help Center"
              subtitle="FAQs and support"
              color={AppColors.cyan}
              onPress={() => Alert.alert("Coming Soon", "Help center is being developed")}
            />
            <SettingRow
              icon="chatbubbles"
              title="Contact Us"
              subtitle="Get in touch with our team"
              color={AppColors.pink}
              onPress={() => Alert.alert("Coming Soon", "Contact feature is being developed")}
              isLast
            />
          </View>

          {/* ============ LOGOUT ============ */}
          <TouchableOpacity
            style={styles.logoutCard}
            onPress={handleLogout}
            activeOpacity={0.7}
          >
            <View style={styles.logoutRow}>
              <View style={styles.logoutIconBox}>
                <Ionicons name="log-out" size={20} color={AppColors.red} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.logoutTxt}>Logout from Account</Text>
                <Text style={styles.logoutSub}>You'll need to sign in again</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={AppColors.red} />
            </View>
          </TouchableOpacity>

          <View style={styles.versionRow}>
            <Text style={styles.versionTxt}>Version 1.0.0</Text>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      )}

      {/* ============ EDIT MODAL ============ */}
      <Modal
        visible={!!editField}
        transparent
        animationType="slide"
        onRequestClose={closeEdit}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={closeEdit}
          />
          <View style={styles.modalBox}>
            {/* Handle bar */}
            <View style={styles.modalHandle} />

            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalIconCircle}>
                <Ionicons
                  name={getFieldIcon(editField || "")}
                  size={24}
                  color={AppColors.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {editField === "password"
                    ? profile.hasPassword
                      ? "Change Password"
                      : "Set Password"
                    : `Edit ${getFieldLabel(editField || "")}`}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {editField === "password"
                    ? "Keep your account secure"
                    : "Update your information"}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={closeEdit}
              >
                <Ionicons name="close" size={22} color={AppColors.textMedium} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {editField === "password" ? (
                <>
                  {profile.hasPassword && (
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Current Password</Text>
                      <View style={styles.inputWrapper}>
                        <Ionicons
                          name="lock-closed-outline"
                          size={18}
                          color={AppColors.textLight}
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={styles.input}
                          placeholder="Enter current password"
                          placeholderTextColor={AppColors.textLight}
                          secureTextEntry={!showCurrentPass}
                          value={currentPassword}
                          onChangeText={setCurrentPassword}
                          autoCapitalize="none"
                        />
                        <TouchableOpacity
                          onPress={() => setShowCurrentPass(!showCurrentPass)}
                          style={styles.eyeBtn}
                        >
                          <Ionicons
                            name={showCurrentPass ? "eye-off" : "eye"}
                            size={18}
                            color={AppColors.textLight}
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>New Password</Text>
                    <View style={styles.inputWrapper}>
                      <Ionicons
                        name="lock-closed-outline"
                        size={18}
                        color={AppColors.textLight}
                        style={styles.inputIcon}
                      />
                      <TextInput
                        style={styles.input}
                        placeholder="Min 6 characters"
                        placeholderTextColor={AppColors.textLight}
                        secureTextEntry={!showNewPass}
                        value={newPassword}
                        onChangeText={setNewPassword}
                        autoCapitalize="none"
                      />
                      <TouchableOpacity
                        onPress={() => setShowNewPass(!showNewPass)}
                        style={styles.eyeBtn}
                      >
                        <Ionicons
                          name={showNewPass ? "eye-off" : "eye"}
                          size={18}
                          color={AppColors.textLight}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Confirm Password</Text>
                    <View style={styles.inputWrapper}>
                      <Ionicons
                        name="lock-closed-outline"
                        size={18}
                        color={AppColors.textLight}
                        style={styles.inputIcon}
                      />
                      <TextInput
                        style={styles.input}
                        placeholder="Re-enter new password"
                        placeholderTextColor={AppColors.textLight}
                        secureTextEntry={!showConfirmPass}
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        autoCapitalize="none"
                      />
                      <TouchableOpacity
                        onPress={() => setShowConfirmPass(!showConfirmPass)}
                        style={styles.eyeBtn}
                      >
                        <Ionicons
                          name={showConfirmPass ? "eye-off" : "eye"}
                          size={18}
                          color={AppColors.textLight}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.hintBox}>
                    <Ionicons
                      name="information-circle"
                      size={14}
                      color={AppColors.indigo}
                    />
                    <Text style={styles.hintText}>
                      Use 6+ characters with a mix of letters and numbers
                    </Text>
                  </View>
                </>
              ) : (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>
                    {getFieldLabel(editField || "")}
                  </Text>
                  <View
                    style={[
                      styles.inputWrapper,
                      editField === "address" && { alignItems: "flex-start" },
                    ]}
                  >
                    <Ionicons
                      name={getFieldIcon(editField || "")}
                      size={18}
                      color={AppColors.textLight}
                      style={[
                        styles.inputIcon,
                        editField === "address" && { marginTop: 14 },
                      ]}
                    />
                    <TextInput
                      style={[
                        styles.input,
                        editField === "address" && styles.textArea,
                      ]}
                      value={editValue}
                      onChangeText={setEditValue}
                      placeholder={`Enter your ${editField}`}
                      placeholderTextColor={AppColors.textLight}
                      multiline={editField === "address"}
                      numberOfLines={editField === "address" ? 4 : 1}
                      keyboardType={
                        editField === "email"
                          ? "email-address"
                          : editField === "phone"
                            ? "phone-pad"
                            : "default"
                      }
                      autoCapitalize={
                        editField === "email" ? "none" : "words"
                      }
                      autoFocus
                    />
                  </View>
                </View>
              )}

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.modalCancelBtn}
                  onPress={closeEdit}
                  activeOpacity={0.7}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalSaveBtn}
                  onPress={validateAndSubmit}
                  disabled={saving}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={[AppColors.primary, AppColors.primaryLight]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.modalSaveGradient}
                  >
                    {saving ? (
                      <ActivityIndicator color="#FFF" />
                    ) : (
                      <>
                        <Ionicons name="checkmark" size={18} color="#FFF" />
                        <Text style={styles.modalSaveText}>Save Changes</Text>
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <FooterNav />
    </View>
  );
}

const SectionHeader = ({ title, icon }: { title: string; icon?: any }) => (
  <View style={styles.sectionHeaderRow}>
    {icon && (
      <Ionicons name={icon} size={16} color={AppColors.primary} />
    )}
    <Text style={styles.sectionHead}>{title}</Text>
  </View>
);

const InfoField = ({
  icon,
  label,
  value,
  color,
  onEdit,
  isLast = false,
  isNotSet = false,
}: any) => (
  <View>
    <TouchableOpacity
      style={styles.infoRow}
      activeOpacity={0.6}
      onPress={onEdit}
    >
      <View style={[styles.iconBox, { backgroundColor: color + "1A" }]}>
        <Ionicons name={icon as any} size={19} color={color} />
      </View>
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text
          style={[
            styles.infoValue,
            isNotSet && { color: AppColors.textLight, fontStyle: "italic" },
          ]}
          numberOfLines={2}
        >
          {value}
        </Text>
      </View>
      <View style={styles.editBtn}>
        <Ionicons name="create-outline" size={14} color={AppColors.primary} />
      </View>
    </TouchableOpacity>
    {!isLast && <View style={styles.divider} />}
  </View>
);

const SettingRow = ({
  icon,
  title,
  subtitle,
  color,
  onPress,
  isLast = false,
}: any) => (
  <View>
    <TouchableOpacity
      style={styles.infoRow}
      activeOpacity={0.6}
      onPress={onPress}
    >
      <View style={[styles.iconBox, { backgroundColor: color + "1A" }]}>
        <Ionicons name={icon as any} size={19} color={color} />
      </View>
      <View style={styles.infoContent}>
        <Text style={styles.settingTitle}>{title}</Text>
        {subtitle && <Text style={styles.settingSubtitle}>{subtitle}</Text>}
      </View>
      <Ionicons
        name="chevron-forward"
        size={14}
        color={AppColors.textLight}
      />
    </TouchableOpacity>
    {!isLast && <View style={styles.divider} />}
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: AppColors.textLight,
  },
  headerActionBtn: {
    width: 36,
    height: 36,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { flex: 1 },
  scrollContent: { padding: 18, paddingBottom: 110 },

  // ============ HERO CARD ============
  heroCard: {
    borderRadius: 22,
    padding: 24,
    marginBottom: 18,
    overflow: "hidden",
    position: "relative",
    shadowColor: AppColors.primary,
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  heroPattern: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  circle: {
    position: "absolute",
    borderRadius: 999,
    backgroundColor: "rgba(212, 175, 55, 0.08)",
  },
  circle1: {
    width: 180,
    height: 180,
    top: -60,
    right: -40,
  },
  circle2: {
    width: 120,
    height: 120,
    bottom: -30,
    left: -30,
  },
  avatarSection: { alignItems: "center", paddingVertical: 10, zIndex: 1 },
  avatarContainer: {
    width: 96,
    height: 96,
    position: "relative",
    marginBottom: 14,
  },
  avatarRing: {
    width: 96,
    height: 96,
    borderRadius: 28,
    padding: 3,
    backgroundColor: "rgba(212, 175, 55, 0.3)",
    borderWidth: 2,
    borderColor: AppColors.primaryAccent,
  },
  avatarGradient: {
    width: "100%",
    height: "100%",
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImg: { width: "100%", height: "100%", borderRadius: 22 },
  avatarTxt: { color: "#FFFFFF", fontSize: 32, fontWeight: "bold" },
  cameraBtn: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 32,
    height: 32,
    backgroundColor: AppColors.primaryAccent,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: AppColors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  nameTxt: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 6,
  },
  badgeRow: { flexDirection: "row", gap: 6, marginBottom: 8 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(212, 175, 55, 0.2)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(212, 175, 55, 0.4)",
  },
  badgeText: {
    fontSize: 11,
    color: AppColors.primaryAccent,
    fontWeight: "700",
  },
  subTxt: {
    fontSize: 13,
    color: "rgba(255, 255, 255, 0.7)",
    marginTop: 2,
  },

  // ============ WHITE CARD ============
  whiteCard: {
    backgroundColor: AppColors.cardBg,
    borderRadius: 18,
    padding: 8,
    marginBottom: 14,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },

  // ============ SECTION HEADER ============
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  sectionHead: {
    fontSize: 14,
    fontWeight: "700",
    color: AppColors.primary,
    letterSpacing: 0.3,
  },

  // ============ INFO ROW ============
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  switchContent: {
    flex: 1,
    marginLeft: 12,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: AppColors.textDark,
  },
  switchSubtitle: {
    fontSize: 11,
    color: AppColors.textLight,
    marginTop: 2,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  infoContent: { flex: 1, marginLeft: 12 },
  infoLabel: {
    fontSize: 11,
    color: AppColors.textLight,
    fontWeight: "500",
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "600",
    color: AppColors.textDark,
    marginTop: 2,
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: AppColors.textDark,
  },
  settingSubtitle: {
    fontSize: 11,
    color: AppColors.textLight,
    marginTop: 2,
  },
  editBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: AppColors.primary + "0D",
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: 1,
    backgroundColor: AppColors.divider,
    marginLeft: 64,
  },
  dividerFull: {
    height: 1,
    backgroundColor: AppColors.divider,
    marginHorizontal: 12,
  },

  // ============ LOGOUT ============
  logoutCard: {
    backgroundColor: AppColors.cardBg,
    borderRadius: 16,
    padding: 14,
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#FFEBEB",
    shadowColor: AppColors.red,
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  logoutRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  logoutIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#FFF1F1",
    alignItems: "center",
    justifyContent: "center",
  },
  logoutTxt: {
    fontSize: 15,
    fontWeight: "700",
    color: AppColors.red,
  },
  logoutSub: {
    fontSize: 11,
    color: AppColors.red,
    opacity: 0.7,
    marginTop: 1,
  },
  versionRow: {
    alignItems: "center",
    marginTop: 16,
  },
  versionTxt: {
    fontSize: 11,
    color: AppColors.textLight,
  },

  // ============ MODAL ============
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalBox: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
    maxHeight: "85%",
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: "#D1D5DB",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.divider,
  },
  modalIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: AppColors.primary + "0D",
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: AppColors.textDark,
  },
  modalSubtitle: {
    fontSize: 12,
    color: AppColors.textLight,
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: AppColors.textMedium,
    marginBottom: 6,
    marginLeft: 4,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: AppColors.border,
    borderRadius: 14,
    backgroundColor: "#FAFBFC",
    paddingHorizontal: 4,
  },
  inputIcon: {
    marginLeft: 12,
    marginRight: 4,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    fontSize: 15,
    color: AppColors.textDark,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: "top",
    paddingTop: 14,
  },
  eyeBtn: {
    padding: 10,
  },
  hintBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: AppColors.indigo + "0D",
    padding: 10,
    borderRadius: 10,
    marginBottom: 8,
  },
  hintText: {
    fontSize: 11,
    color: AppColors.indigo,
    flex: 1,
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: "600",
    color: AppColors.textMedium,
  },
  modalSaveBtn: {
    flex: 1.5,
    borderRadius: 14,
    overflow: "hidden",
  },
  modalSaveGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    gap: 6,
  },
  modalSaveText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFF",
  },
});
