import { usePageRefresh } from "@/hooks/usePageRefresh";
import React, { useState } from "react";
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { Text, TextInput, useTheme, Snackbar } from "react-native-paper";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { registerUserApi } from "@/apis/modules/auth.api";
import { restApi } from "@/apis/config/axiosConfig";
import { useQueryClient } from "@tanstack/react-query";

export default function OmsAddPartnerScreen() {
  const pageRefresh = usePageRefresh();
  const theme = useTheme();
  const isDark = theme.dark;
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ referralCode: string }>();

  // Profile Type: false = Business, true = Freelancer (Matching Web YourPartnersPage)
  const [isFreelance, setIsFreelance] = useState(false);

  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ visible: false, message: "", type: "error" });

  const bg = isDark ? "#0D1117" : "#F5F7FF";
  const cardBg = isDark ? "#161B27" : "#FFFFFF";
  const borderColor = isDark ? "#2D3748" : "#E8EDF5";
  const textColor = isDark ? "#E8EAF0" : "#1A1D2E";
  const labelColor = isDark ? "#8B95A9" : "#6B7280";

  const handleCreate = async () => {
    if (!fullName.trim() || !email.trim() || !contact.trim() || !password) {
      setSnackbar({ visible: true, message: "Please fill all required fields (*)", type: "error" });
      return;
    }

    if (!isFreelance && !companyName.trim()) {
      setSnackbar({ visible: true, message: "Company name is required for Business partners", type: "error" });
      return;
    }

    if (password.length < 6) {
      setSnackbar({ visible: true, message: "Password must be at least 6 characters long", type: "error" });
      return;
    }

    setLoading(true);
    try {
      // If freelancer, company name is automatically the full name
      const finalCompanyName = isFreelance
        ? fullName.trim()
        : companyName.trim();

      const payload = {
        username: fullName.trim(),
        email: email.toLowerCase().trim(),
        contact: contact.trim(),
        password: password,
        role: "AGGREGATOR_ADMIN",
        companyName: finalCompanyName,
        aggregatorType: "CHANNEL_PARTNER",
        isOmsEnabled: true,
        hasRegisteredBusiness: !isFreelance,
        referralCode: params.referralCode,
      };

      const response = await registerUserApi(payload);

      if (response?.success) {
        // Create company profile via REST API
        const companyId = response.companyId;
        if (companyId) {
          try {
            await restApi.post("/companies", {
              name: finalCompanyName,
              email: email.toLowerCase().trim(),
              contactNumber: contact.trim(),
              companyId,
            });
          } catch (companyError) {
            console.warn("Failed to create company profile:", companyError);
          }
        }

        queryClient.invalidateQueries({ queryKey: ["omsPartners"] });
        setSnackbar({ visible: true, message: `Partner ${finalCompanyName} created successfully! 🎉`, type: "success" });
        setTimeout(() => {
          router.back();
        }, 1400);
      } else {
        setSnackbar({ visible: true, message: response?.message || "Failed to create partner", type: "error" });
      }
    } catch (error: any) {
      const msg = error?.response?.errors?.[0]?.message || error?.message || "Something went wrong";
      setSnackbar({ visible: true, message: msg, type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <LinearGradient
        colors={isDark ? ["#060818", "#0D1117"] : ["#EEF2FF", "#F5F7FF"]}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Pressable onPress={() => router.back()} style={{ paddingRight: 16 }}>
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </Pressable>
          <View>
            <Text style={{ color: textColor, fontSize: 20, fontWeight: "800" }}>
              Add Channel Partner
            </Text>
            <Text style={{ color: labelColor, fontSize: 12, marginTop: 1 }}>
              Onboard a partner under your referral code
            </Text>
          </View>
        </View>
      </View>

      <KeyboardAwareScrollView refreshControl={pageRefresh} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        <View style={{ backgroundColor: cardBg, borderRadius: 20, padding: 20, borderWidth: 1, borderColor }}>

          {/* Referral Code Info Banner */}
          <View
            style={{
              marginBottom: 18,
              backgroundColor: isDark ? "rgba(99,102,241,0.12)" : "#EEF2FF",
              padding: 12,
              borderRadius: 12,
              flexDirection: "row",
              alignItems: "center",
              borderWidth: 1,
              borderColor: isDark ? "rgba(99,102,241,0.25)" : "rgba(99,102,241,0.2)",
            }}
          >
            <Ionicons name="information-circle" size={20} color="#6366F1" style={{ marginRight: 8 }} />
            <Text style={{ color: isDark ? "#A5B4FC" : "#6366F1", flex: 1, fontSize: 12, fontWeight: "600" }}>
              Partner will be tracked under your OMS Referral Code: <Text style={{ fontWeight: "800" }}>{params.referralCode || "Default"}</Text>
            </Text>
          </View>

          {/* Partner Profile Type Toggle: Business vs Freelancer */}
          <View style={{ marginBottom: 18 }}>
            <Text style={{ color: textColor, fontSize: 13, fontWeight: "700", marginBottom: 8 }}>
              Partner Profile Type
            </Text>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {/* Option A: Business */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setIsFreelance(false)}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  backgroundColor: !isFreelance ? "#6366F1" : isDark ? "#0D1117" : "#F8FAFC",
                  borderWidth: 1,
                  borderColor: !isFreelance ? "#6366F1" : borderColor,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <Ionicons name="business" size={17} color={!isFreelance ? "#FFFFFF" : textColor} />
                <View>
                  <Text style={{ color: !isFreelance ? "#FFFFFF" : textColor, fontSize: 13, fontWeight: "700" }}>
                    Business
                  </Text>
                  <Text style={{ color: !isFreelance ? "rgba(255,255,255,0.8)" : labelColor, fontSize: 10 }}>
                    Firm / Agency
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Option B: Freelancer */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setIsFreelance(true);
                  setCompanyName("");
                }}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  backgroundColor: isFreelance ? "#6366F1" : isDark ? "#0D1117" : "#F8FAFC",
                  borderWidth: 1,
                  borderColor: isFreelance ? "#6366F1" : borderColor,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <Ionicons name="person" size={17} color={isFreelance ? "#FFFFFF" : textColor} />
                <View>
                  <Text style={{ color: isFreelance ? "#FFFFFF" : textColor, fontSize: 13, fontWeight: "700" }}>
                    Freelancer
                  </Text>
                  <Text style={{ color: isFreelance ? "rgba(255,255,255,0.8)" : labelColor, fontSize: 10 }}>
                    Individual Partner
                  </Text>
                </View>
              </TouchableOpacity>
            </View>

            {isFreelance && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginTop: 8,
                  backgroundColor: isDark ? "rgba(99,102,241,0.08)" : "#F0F4FF",
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  gap: 6,
                }}
              >
                <Ionicons name="information-circle-outline" size={14} color="#6366F1" />
                <Text style={{ color: isDark ? "#A5B4FC" : "#4F46E5", fontSize: 11, fontWeight: "500", flex: 1 }}>
                  Freelancer mode: Company Name field is hidden and will automatically use Full Name.
                </Text>
              </View>
            )}
          </View>

          {/* Full Name */}
          <TextInput
            label="Full Name *"
            value={fullName}
            onChangeText={setFullName}
            mode="outlined"
            placeholder="Partner's legal name"
            placeholderTextColor={labelColor}
            style={[styles.input, { backgroundColor: isDark ? "#0D1117" : "#FFF" }]}
            outlineColor={borderColor}
            activeOutlineColor="#6366F1"
            textColor={textColor}
          />

          {/* Company Name (Only visible when Business is selected) */}
          {!isFreelance && (
            <TextInput
              label="Company / Firm Name *"
              value={companyName}
              onChangeText={setCompanyName}
              mode="outlined"
              placeholder="Registered business / agency name"
              placeholderTextColor={labelColor}
              style={[styles.input, { backgroundColor: isDark ? "#0D1117" : "#FFF" }]}
              outlineColor={borderColor}
              activeOutlineColor="#6366F1"
              textColor={textColor}
            />
          )}

          {/* Email Address */}
          <TextInput
            label="Email Address *"
            value={email}
            onChangeText={setEmail}
            mode="outlined"
            placeholder="partner@example.com"
            placeholderTextColor={labelColor}
            keyboardType="email-address"
            autoCapitalize="none"
            style={[styles.input, { backgroundColor: isDark ? "#0D1117" : "#FFF" }]}
            outlineColor={borderColor}
            activeOutlineColor="#6366F1"
            textColor={textColor}
          />

          {/* Contact Number */}
          <TextInput
            label="Contact Number *"
            value={contact}
            onChangeText={setContact}
            mode="outlined"
            placeholder="10-digit mobile number"
            placeholderTextColor={labelColor}
            keyboardType="phone-pad"
            maxLength={15}
            style={[styles.input, { backgroundColor: isDark ? "#0D1117" : "#FFF" }]}
            outlineColor={borderColor}
            activeOutlineColor="#6366F1"
            textColor={textColor}
          />

          {/* Password */}
          <TextInput
            label="Initial Password *"
            value={password}
            onChangeText={setPassword}
            mode="outlined"
            placeholder="Min 6 characters"
            placeholderTextColor={labelColor}
            secureTextEntry={!showPassword}
            right={<TextInput.Icon icon={showPassword ? "eye-off" : "eye"} onPress={() => setShowPassword(!showPassword)} color={labelColor} />}
            style={[styles.input, { backgroundColor: isDark ? "#0D1117" : "#FFF" }]}
            outlineColor={borderColor}
            activeOutlineColor="#6366F1"
            textColor={textColor}
          />

          {/* Create Button */}
          <Pressable
            onPress={handleCreate}
            disabled={loading}
            style={({ pressed }) => [
              {
                backgroundColor: "#6366F1",
                paddingVertical: 15,
                borderRadius: 14,
                alignItems: "center",
                marginTop: 10,
                shadowColor: "#6366F1",
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.3,
                shadowRadius: 5,
                elevation: 3,
              },
              pressed && { opacity: 0.8 },
              loading && { opacity: 0.7 }
            ]}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={{ color: "#FFF", fontSize: 16, fontWeight: "800" }}>
                Create Partner Account
              </Text>
            )}
          </Pressable>
        </View>
      </KeyboardAwareScrollView>

      <Snackbar
        visible={snackbar.visible}
        onDismiss={() => setSnackbar({ ...snackbar, visible: false })}
        duration={3000}
        style={{ backgroundColor: snackbar.type === "error" ? "#EF4444" : "#22C55E" }}
      >
        <Text style={{ color: "#FFF", fontWeight: "600" }}>{snackbar.message}</Text>
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    marginBottom: 16,
  },
});

