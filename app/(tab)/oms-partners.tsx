import { getOmsPartnersApi, getOmsReferralCodeApi, OmsPartnerItem } from "@/apis/modules/OmsAuth.api";
import { useCustomerApplications } from "@/hooks/use-customer-applications_rest";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Text, useTheme } from "react-native-paper";

const KYC_STATUS_CONFIG: Record<
  string,
  { color: string; bg: string; border: string; icon: keyof typeof Ionicons.glyphMap; label: string }
> = {
  approved: {
    color: "#10B981",
    bg: "rgba(16, 185, 129, 0.12)",
    border: "rgba(16, 185, 129, 0.3)",
    icon: "checkmark-circle",
    label: "KYC Approved",
  },
  pending: {
    color: "#F59E0B",
    bg: "rgba(245, 158, 11, 0.12)",
    border: "rgba(245, 158, 11, 0.3)",
    icon: "time",
    label: "KYC Pending",
  },
  rejected: {
    color: "#EF4444",
    bg: "rgba(239, 68, 68, 0.12)",
    border: "rgba(239, 68, 68, 0.3)",
    icon: "close-circle",
    label: "KYC Rejected",
  },
  under_review: {
    color: "#3B82F6",
    bg: "rgba(59, 130, 246, 0.12)",
    border: "rgba(59, 130, 246, 0.3)",
    icon: "eye",
    label: "Under Review",
  },
};

function formatCurrency(amount?: number | string) {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (!num || isNaN(num)) return "₹0";
  if (num >= 10000000) {
    return `₹${(num / 10000000).toFixed(2)} Cr`;
  }
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(2)} L`;
  }
  return `₹${Math.round(num).toLocaleString("en-IN")}`;
}

function PartnerCard({
  partner,
  isDark,
  router,
}: {
  partner: OmsPartnerItem;
  isDark: boolean;
  router: any;
}) {
  const kycConfig =
    KYC_STATUS_CONFIG[partner.kycStatus?.toLowerCase() ?? "pending"] ?? KYC_STATUS_CONFIG.pending;
  const cardBg = isDark ? "#161B27" : "#FFFFFF";
  const borderColor = isDark ? "#2D3748" : "#E8EDF5";
  const labelColor = isDark ? "#8B95A9" : "#6B7280";
  const textColor = isDark ? "#E8EAF0" : "#1A1D2E";

  const initial = (partner.companyName || "?").charAt(0).toUpperCase();

  // Live applications count for this partner
  const { data: restAppsData } = useCustomerApplications({
    companyId: partner.companyId ? Number(partner.companyId) : undefined,
    enabled: !!partner.companyId,
    limit: 1,
  });
  const liveAppsCount = restAppsData?.count ?? (partner.totalApplicationsSubmitted ?? 0);

  const joinedDate = partner.createdAt
    ? new Date(partner.createdAt).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

  return (
    <View
      style={{
        backgroundColor: cardBg,
        borderRadius: 20,
        padding: 16,
        marginBottom: 14,
        borderWidth: 1,
        borderColor,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: isDark ? 0.35 : 0.05,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      {/* Top Row: Avatar + Name/ID + KYC Badge */}
      <Pressable
        onPress={() => {
          router.push({
            pathname: "/(tab)/oms-partner-detail",
            params: {
              aggregatorProfileId: partner._id,
              companyId: partner.companyId,
              companyName: partner.companyName,
              kycStatus: partner.kycStatus,
            },
          });
        }}
        style={{ flexDirection: "row", alignItems: "center", marginBottom: 14 }}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 16,
            backgroundColor: isDark ? "rgba(99,102,241,0.2)" : "rgba(99,102,241,0.1)",
            borderWidth: 1,
            borderColor: "rgba(99,102,241,0.3)",
            alignItems: "center",
            justifyContent: "center",
            marginRight: 12,
          }}
        >
          <Text style={{ color: "#6366F1", fontSize: 20, fontWeight: "800" }}>{initial}</Text>
        </View>

        <View style={{ flex: 1, marginRight: 8 }}>
          <Text style={{ color: textColor, fontSize: 16, fontWeight: "700" }} numberOfLines={1}>
            {partner.companyName}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
            {partner.companyId ? (
              <View
                style={{
                  backgroundColor: isDark ? "#1F2937" : "#F3F4F6",
                  paddingHorizontal: 7,
                  paddingVertical: 1.5,
                  borderRadius: 6,
                }}
              >
                <Text style={{ color: labelColor, fontSize: 11, fontFamily: "monospace", fontWeight: "600" }}>
                  ID: #{partner.companyId}
                </Text>
              </View>
            ) : null}
            <Text style={{ color: labelColor, fontSize: 11 }}>• Joined {joinedDate}</Text>
          </View>
        </View>

        {/* KYC Badge */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: kycConfig.bg,
            borderWidth: 1,
            borderColor: kycConfig.border,
            borderRadius: 20,
            paddingHorizontal: 10,
            paddingVertical: 4.5,
            gap: 4,
          }}
        >
          <Ionicons name={kycConfig.icon} size={12} color={kycConfig.color} />
          <Text style={{ color: kycConfig.color, fontSize: 11, fontWeight: "700" }}>
            {kycConfig.label}
          </Text>
        </View>
      </Pressable>

      {/* Stats Strip */}
      <View
        style={{
          flexDirection: "row",
          backgroundColor: isDark ? "#0D1117" : "#F8FAFF",
          borderRadius: 14,
          paddingVertical: 10,
          paddingHorizontal: 12,
          borderWidth: 1,
          borderColor: isDark ? "#1F2937" : "#EDF2F7",
          marginBottom: 12,
        }}
      >
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={{ color: labelColor, fontSize: 10, fontWeight: "700", textTransform: "uppercase" }}>
            Apps
          </Text>
          <Text style={{ color: textColor, fontSize: 16, fontWeight: "800", marginTop: 2 }}>
            {liveAppsCount}
          </Text>
        </View>

        <View style={{ width: 1, backgroundColor: borderColor, height: "70%", alignSelf: "center" }} />

        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={{ color: labelColor, fontSize: 10, fontWeight: "700", textTransform: "uppercase" }}>
            Approved
          </Text>
          <Text style={{ color: "#10B981", fontSize: 16, fontWeight: "800", marginTop: 2 }}>
            {partner.totalApplicationsApproved ?? 0}
          </Text>
        </View>

        <View style={{ width: 1, backgroundColor: borderColor, height: "70%", alignSelf: "center" }} />

        <View style={{ flex: 1.2, alignItems: "center" }}>
          <Text style={{ color: labelColor, fontSize: 10, fontWeight: "700", textTransform: "uppercase" }}>
            Volume
          </Text>
          <Text style={{ color: "#6366F1", fontSize: 15, fontWeight: "800", marginTop: 2 }} numberOfLines={1}>
            {formatCurrency(partner.totalDisbursedAmount)}
          </Text>
        </View>
      </View>

      {/* Action Buttons: Apply Now & Track Apps */}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            router.push({
              pathname: "/create-application",
              params: {
                companyId: String(partner.companyId),
                partnerName: partner.companyName,
              },
            });
          }}
          style={{
            flex: 1,
            backgroundColor: "#6366F1",
            paddingVertical: 11,
            borderRadius: 12,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            shadowColor: "#6366F1",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.25,
            shadowRadius: 4,
            elevation: 2,
          }}
        >
          <Ionicons name="add-circle" size={17} color="#FFFFFF" />
          <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700" }}>Apply Now</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            router.push({
              pathname: "/(tab)/oms-partner-detail",
              params: {
                aggregatorProfileId: partner._id,
                companyId: partner.companyId,
                companyName: partner.companyName,
                kycStatus: partner.kycStatus,
              },
            });
          }}
          style={{
            flex: 1,
            backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#F1F5F9",
            borderWidth: 1,
            borderColor,
            paddingVertical: 11,
            borderRadius: 12,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          <Ionicons name="eye-outline" size={17} color={textColor} />
          <Text style={{ color: textColor, fontSize: 13, fontWeight: "700" }}>Track Apps</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function OmsPartnersScreen() {
  const theme = useTheme();
  const isDark = theme.dark;
  const router = useRouter();

  const [codeCopied, setCodeCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [kycFilter, setKycFilter] = useState<string>("all");
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Fetch referral code
  const {
    data: referralData,
    isLoading: isCodeLoading,
    refetch: refetchReferral,
  } = useQuery({
    queryKey: ["omsReferralCode"],
    queryFn: getOmsReferralCodeApi,
    retry: 1,
  });

  // Fetch partners
  const {
    data: partnersData,
    isLoading: isPartnersLoading,
    refetch: refetchPartners,
    isRefetching,
  } = useQuery({
    queryKey: ["omsPartners"],
    queryFn: getOmsPartnersApi,
    retry: 1,
  });

  useEffect(() => {
    Animated.spring(fadeAnim, {
      toValue: 1,
      tension: 60,
      friction: 10,
      useNativeDriver: true,
    }).start();
  }, []);

  const bg = isDark ? "#0D1117" : "#F5F7FF";
  const cardBg = isDark ? "#161B27" : "#FFFFFF";
  const borderColor = isDark ? "#2D3748" : "#E8EDF5";
  const textColor = isDark ? "#E8EAF0" : "#1A1D2E";
  const labelColor = isDark ? "#8B95A9" : "#6B7280";

  const partners = partnersData?.partners ?? [];
  const totalCount = partnersData?.totalCount ?? partners.length;

  // Overall Statistics across partners (matching Web YourPartnersPage)
  const stats = useMemo(() => {
    let totalApps = 0;
    let totalApproved = 0;
    let totalDisbursed = 0;

    partners.forEach((p) => {
      totalApps += p.totalApplicationsSubmitted ?? 0;
      totalApproved += p.totalApplicationsApproved ?? 0;
      totalDisbursed += p.totalDisbursedAmount ?? 0;
    });

    return { totalApps, totalApproved, totalDisbursed };
  }, [partners]);

  // Search & KYC filtered partners
  const filteredPartners = useMemo(() => {
    return partners.filter((p) => {
      const matchesSearch =
        !searchTerm.trim() ||
        p.companyName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        String(p.companyId || "").includes(searchTerm.trim());

      const status = (p.kycStatus || "pending").toLowerCase();
      const matchesKyc = kycFilter === "all" || status === kycFilter;

      return matchesSearch && matchesKyc;
    });
  }, [partners, searchTerm, kycFilter]);

  const copyCode = async () => {
    if (!referralData?.referralCode) return;
    await Clipboard.setStringAsync(referralData.referralCode);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2200);
  };

  const copyLink = async () => {
    const link =
      referralData?.signupLink ||
      `https://lendgrid.in/signup?ref=${encodeURIComponent(referralData?.referralCode || "")}&source=oms`;
    await Clipboard.setStringAsync(link);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2200);
  };

  const shareWhatsApp = () => {
    if (!referralData?.referralCode) return;
    const link =
      referralData.signupLink ||
      `https://lendgrid.in/signup?ref=${encodeURIComponent(referralData.referralCode)}&source=oms`;
    const msg = `Hi! I'd like to onboard you as a Channel Partner on LendGrid.\n\nSign up using my referral link:\n${link}\n\nReferral Code: ${referralData.referralCode}`;
    const url = `whatsapp://send?text=${encodeURIComponent(msg)}`;
    Linking.openURL(url).catch(() =>
      Linking.openURL(`https://wa.me/?text=${encodeURIComponent(msg)}`).catch(() => {})
    );
  };

  const openAddPartner = () => {
    if (!referralData?.referralCode) {
      alert("Referral Code is loading. Please wait a moment.");
      return;
    }
    router.push({
      pathname: "/(tab)/oms-add-partner",
      params: { referralCode: referralData.referralCode },
    });
  };

  const handleRefreshAll = () => {
    refetchReferral();
    refetchPartners();
  };

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <LinearGradient
        colors={isDark ? ["#060818", "#0D1117"] : ["#EEF2FF", "#F5F7FF"]}
        style={StyleSheet.absoluteFillObject}
      />

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 130 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={handleRefreshAll}
            tintColor={theme.colors.primary}
          />
        }
      >
        <Animated.View style={{ opacity: fadeAnim }}>
          {/* ── Referral Code Card (Matching Web) ── */}
          <View
            style={{
              backgroundColor: cardBg,
              borderRadius: 20,
              padding: 20,
              marginBottom: 16,
              borderWidth: 1,
              borderColor,
              overflow: "hidden",
              shadowColor: "#6366F1",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: isDark ? 0.2 : 0.08,
              shadowRadius: 10,
              elevation: 3,
            }}
          >
            <LinearGradient
              colors={isDark ? ["rgba(99,102,241,0.14)", "transparent"] : ["rgba(99,102,241,0.06)", "transparent"]}
              style={StyleSheet.absoluteFillObject}
            />

            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", flex: 1, marginRight: 8 }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    backgroundColor: "rgba(99,102,241,0.15)",
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 10,
                  }}
                >
                  <Ionicons name="sparkles" size={18} color="#6366F1" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: textColor, fontWeight: "700", fontSize: 15 }}>
                    OMS Referral Code
                  </Text>
                  <Text style={{ color: labelColor, fontSize: 12 }}>
                    Share to onboard Channel Partners directly
                  </Text>
                </View>
              </View>

              {/* Refresh Button */}
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleRefreshAll}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#F1F5F9",
                  borderWidth: 1,
                  borderColor,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons
                  name="reload"
                  size={16}
                  color={textColor}
                  style={isRefetching ? { transform: [{ rotate: "45deg" }] } : undefined}
                />
              </TouchableOpacity>
            </View>

            {/* Code Box */}
            <Pressable
              onPress={copyCode}
              style={{
                backgroundColor: isDark ? "#0D1117" : "#F0F2FF",
                borderRadius: 14,
                paddingVertical: 14,
                paddingHorizontal: 18,
                alignItems: "center",
                borderWidth: 1.5,
                borderColor: isDark ? "rgba(99,102,241,0.3)" : "rgba(99,102,241,0.25)",
                flexDirection: "row",
                justifyContent: "space-between",
                marginBottom: 12,
              }}
            >
              <Text style={{ color: "#6366F1", fontSize: 22, fontWeight: "800", letterSpacing: 3 }}>
                {isCodeLoading ? "Loading..." : referralData?.referralCode ?? "—"}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <Ionicons
                  name={codeCopied ? "checkmark-circle" : "copy-outline"}
                  size={19}
                  color={codeCopied ? "#10B981" : "#6366F1"}
                />
                <Text style={{ color: codeCopied ? "#10B981" : "#6366F1", fontSize: 12, fontWeight: "700" }}>
                  {codeCopied ? "Copied!" : "Copy"}
                </Text>
              </View>
            </Pressable>

            {/* Action Buttons */}
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={shareWhatsApp}
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "#22C55E",
                  borderRadius: 12,
                  paddingVertical: 12,
                  gap: 6,
                }}
              >
                <Ionicons name="logo-whatsapp" size={17} color="#FFF" />
                <Text style={{ color: "#FFF", fontWeight: "700", fontSize: 13 }}>WhatsApp</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={openAddPartner}
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "#6366F1",
                  borderRadius: 12,
                  paddingVertical: 12,
                  gap: 6,
                }}
              >
                <Ionicons name="person-add" size={17} color="#FFF" />
                <Text style={{ color: "#FFF", fontWeight: "700", fontSize: 13 }}>Add Partner</Text>
              </TouchableOpacity>
            </View>

            {/* Direct Link Strip */}
            {referralData?.signupLink ? (
              <Pressable
                onPress={copyLink}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "#F9FAFB",
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: isDark ? "#1F2937" : "#E5E7EB",
                  marginTop: 2,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1, marginRight: 8 }}>
                  <Text style={{ color: labelColor, fontSize: 11, fontWeight: "700" }}>Direct Link:</Text>
                  <Text style={{ color: textColor, fontSize: 11, fontFamily: "monospace", flex: 1 }} numberOfLines={1}>
                    {referralData.signupLink}
                  </Text>
                </View>
                <Text style={{ color: linkCopied ? "#10B981" : "#6366F1", fontSize: 11, fontWeight: "700" }}>
                  {linkCopied ? "Copied!" : "Copy"}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* ── Aggregate Stats Cards (3 cards, exact match with Web) ── */}
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 18 }}>
            {/* Card 1: Partners Onboarded */}
            <View
              style={{
                flex: 1,
                backgroundColor: cardBg,
                borderRadius: 16,
                padding: 14,
                borderWidth: 1,
                borderColor,
                justifyContent: "center",
              }}
            >
              <Text style={{ color: labelColor, fontSize: 11, fontWeight: "600" }}>Partners</Text>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
                <Text style={{ color: textColor, fontSize: 20, fontWeight: "800" }}>{totalCount}</Text>
                <Ionicons name="people-outline" size={18} color="#6366F1" />
              </View>
            </View>

            {/* Card 2: Applications Submitted */}
            <View
              style={{
                flex: 1,
                backgroundColor: cardBg,
                borderRadius: 16,
                padding: 14,
                borderWidth: 1,
                borderColor,
                justifyContent: "center",
              }}
            >
              <Text style={{ color: labelColor, fontSize: 11, fontWeight: "600" }}>Applications</Text>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
                <Text style={{ color: "#6366F1", fontSize: 20, fontWeight: "800" }}>{stats.totalApps}</Text>
                <Ionicons name="document-text-outline" size={18} color="#6366F1" />
              </View>
            </View>

            {/* Card 3: Disbursed Volume */}
            <View
              style={{
                flex: 1.3,
                backgroundColor: cardBg,
                borderRadius: 16,
                padding: 14,
                borderWidth: 1,
                borderColor,
                justifyContent: "center",
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ color: labelColor, fontSize: 11, fontWeight: "600" }}>Disbursed</Text>
                <View
                  style={{
                    backgroundColor: "rgba(16,185,129,0.12)",
                    paddingHorizontal: 5,
                    paddingVertical: 1,
                    borderRadius: 4,
                  }}
                >
                  <Text style={{ color: "#10B981", fontSize: 9, fontWeight: "800" }}>
                    {stats.totalApproved} apprv
                  </Text>
                </View>
              </View>
              <Text style={{ color: "#10B981", fontSize: 17, fontWeight: "800", marginTop: 4 }} numberOfLines={1}>
                {formatCurrency(stats.totalDisbursed)}
              </Text>
            </View>
          </View>

          {/* ── Search Bar & KYC Filter Tabs ── */}
          <View style={{ marginBottom: 14 }}>
            {/* Search Input */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: cardBg,
                borderRadius: 14,
                paddingHorizontal: 12,
                borderWidth: 1,
                borderColor,
                marginBottom: 10,
              }}
            >
              <Ionicons name="search" size={18} color={labelColor} style={{ marginRight: 8 }} />
              <TextInput
                value={searchTerm}
                onChangeText={setSearchTerm}
                placeholder="Search by company name or ID..."
                placeholderTextColor={labelColor}
                style={{
                  flex: 1,
                  paddingVertical: 11,
                  color: textColor,
                  fontSize: 13,
                  fontWeight: "600",
                }}
              />
              {searchTerm ? (
                <TouchableOpacity onPress={() => setSearchTerm("")}>
                  <Ionicons name="close-circle" size={18} color={labelColor} />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Filter Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
              {[
                { key: "all", label: "All" },
                { key: "approved", label: "Approved" },
                { key: "pending", label: "Pending" },
                { key: "under_review", label: "Under Review" },
                { key: "rejected", label: "Rejected" },
              ].map((pill) => {
                const isSelected = kycFilter === pill.key;
                return (
                  <TouchableOpacity
                    key={pill.key}
                    activeOpacity={0.7}
                    onPress={() => setKycFilter(pill.key)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 7,
                      borderRadius: 18,
                      backgroundColor: isSelected ? "#6366F1" : isDark ? "#1C2333" : "#E2E8F0",
                      marginRight: 8,
                      borderWidth: 1,
                      borderColor: isSelected ? "#6366F1" : borderColor,
                    }}
                  >
                    <Text
                      style={{
                        color: isSelected ? "#FFFFFF" : textColor,
                        fontSize: 12,
                        fontWeight: isSelected ? "700" : "600",
                      }}
                    >
                      {pill.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8, paddingHorizontal: 2 }}>
              <Text style={{ color: labelColor, fontSize: 12, fontWeight: "600" }}>
                Channel Partners
              </Text>
              <Text style={{ color: labelColor, fontSize: 12, fontWeight: "700" }}>
                {filteredPartners.length} of {totalCount} Total
              </Text>
            </View>
          </View>

          {/* ── Partners List ── */}
          {isPartnersLoading ? (
            <View style={{ alignItems: "center", paddingVertical: 50 }}>
              <ActivityIndicator size="large" color="#6366F1" />
              <Text style={{ color: labelColor, marginTop: 12, fontSize: 13, fontWeight: "600" }}>
                Loading partners...
              </Text>
            </View>
          ) : filteredPartners.length === 0 ? (
            <View
              style={{
                backgroundColor: cardBg,
                borderRadius: 20,
                padding: 36,
                alignItems: "center",
                borderWidth: 1,
                borderColor,
                marginTop: 8,
              }}
            >
              <Ionicons name="people-outline" size={48} color={labelColor} />
              <Text style={{ color: textColor, fontWeight: "700", fontSize: 16, marginTop: 12 }}>
                {searchTerm || kycFilter !== "all" ? "No Matching Partners" : "No Partners Yet"}
              </Text>
              <Text style={{ color: labelColor, fontSize: 13, textAlign: "center", marginTop: 6, lineHeight: 18 }}>
                {searchTerm || kycFilter !== "all"
                  ? "Try adjusting your search terms or filters."
                  : "Share your referral code above to onboard your first Channel Partner."}
              </Text>
            </View>
          ) : (
            filteredPartners.map((partner) => (
              <PartnerCard key={partner._id} partner={partner} isDark={isDark} router={router} />
            ))
          )}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({});
