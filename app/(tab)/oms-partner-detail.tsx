import { usePageRefresh } from "@/hooks/usePageRefresh";
import { Ionicons, Feather } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState, useEffect, useMemo } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Text, useTheme } from "react-native-paper";

import { useCustomerApplications } from "@/hooks/use-customer-applications_rest";
import { fetchTickets, TicketItem } from "@/apis/modules/tickets.api_rest";
import { coreApi } from "@/apis/config/axiosConfig";
import { generateApplicationNumber, getPrettyError } from "@/lib/utils/utils";

const STATUS_CONFIG: Record<string, { color: string; bg: string }> = {
  submitted: { color: "#3B82F6", bg: "rgba(59, 130, 246, 0.12)" },
  processing: { color: "#F59E0B", bg: "rgba(245, 158, 11, 0.12)" },
  approved: { color: "#22C55E", bg: "rgba(34, 197, 94, 0.12)" },
  rejected: { color: "#EF4444", bg: "rgba(239, 68, 68, 0.12)" },
  disbursed: { color: "#8B5CF6", bg: "rgba(139, 92, 246, 0.12)" },
  hold: { color: "#EAB308", bg: "rgba(234, 179, 8, 0.12)" },
  "application sent": { color: "#6366F1", bg: "rgba(99, 102, 241, 0.12)" },
};

const PROVIDER_OPTIONS = [
  "Aditya Birla Finance Limited",
  "Axis Bank",
  "Bajaj Finance",
  "Bank of Baroda",
  "Canara Bank",
  "Cholamandalam",
  "Credit Saison",
  "Deutsche Bank",
  "Godrej Capital",
  "HDFC Bank",
  "HSBC Bank",
  "ICICI Bank",
  "IDFC First Bank",
  "IndusInd Bank",
  "Incred",
  "Kotak Mahindra Bank",
  "L&T Finance",
  "Lendingkart",
  "Paysense",
  "Poonawalla Fincorp",
  "Punjab National Bank",
  "Shriram Finance",
  "SMFG India Credit",
  "Standard Chartered Bank",
  "State Bank of India",
  "Tata Capital",
  "Yes Bank",
];

const LOAN_TYPES = [
  { value: "personal loan", label: "Personal Loan" },
  { value: "business loan", label: "Business Loan" },
  { value: "professional loan", label: "Professional Loan" },
  { value: "home loan", label: "Home Loan" },
  { value: "lap", label: "Loan Against Property (LAP)" },
  { value: "education loan", label: "Education Loan" },
];

const AMOUNT_PRESETS = [
  { label: "₹2L", value: 200000 },
  { label: "₹5L", value: 500000 },
  { label: "₹10L", value: 1000000 },
  { label: "₹25L", value: 2500000 },
  { label: "₹50L", value: 5000000 },
  { label: "₹1Cr", value: 10000000 },
];

const TENURE_PRESETS = ["1", "2", "3", "5", "7", "10", "15", "20"];

const sanitizeAmount = (amt: any): string => {
  if (amt === undefined || amt === null || amt === "") return "";
  const str = String(amt).trim();
  if (str.includes(".")) {
    const parts = str.split(".");
    const integerPart = parts[0].replace(/[^0-9]/g, "");
    return integerPart || "0";
  }
  return str.replace(/[^0-9]/g, "");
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
  return `₹${num.toLocaleString("en-IN")}`;
}

function formatDate(dateStr?: string) {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export default function OmsPartnerDetailScreen() {
  const theme = useTheme();
  const isDark = theme.dark;
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{
    aggregatorProfileId: string;
    companyId: string;
    companyName: string;
    kycStatus: string;
  }>();

  const [activeTab, setActiveTab] = useState<"apps" | "tickets">("apps");
  const [selectedAppForView, setSelectedAppForView] = useState<any | null>(null);
  const [cloneTarget, setCloneTarget] = useState<any | null>(null);

  // In-modal clone state
  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const [providerSearch, setProviderSearch] = useState<string>("");
  const [cloneAmount, setCloneAmount] = useState<string>("");
  const [cloneTenure, setCloneTenure] = useState<string>("5");
  const [cloneLoanType, setCloneLoanType] = useState<string>("personal loan");
  const [cloneLoanCategory, setCloneLoanCategory] = useState<"unsecured" | "secured">("unsecured");
  const [isCloning, setIsCloning] = useState(false);
  const [cloneError, setCloneError] = useState<string | null>(null);
  const [cloneSuccessMsg, setCloneSuccessMsg] = useState<string | null>(null);
  const [duplicateInfo, setDuplicateInfo] = useState<{
    isDuplicate: boolean;
    message: string;
    daysRemaining?: number;
    application?: any;
    ticket?: any;
  } | null>(null);
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState<boolean>(false);

  // Fetch loan applications via REST using partner companyId
  const {
    data: restAppsData,
    isLoading: isAppsLoading,
    refetch: refetchApps,
  } = useCustomerApplications({
    companyId: params.companyId ? Number(params.companyId) : undefined,
    enabled: !!params.companyId && activeTab === "apps",
    limit: 50,
  });

  // Fetch tickets
  const {
    data: ticketsData,
    isLoading: isTicketsLoading,
    refetch: refetchTickets,
  } = useQuery({
    queryKey: ["omsPartnerTickets", params.companyId],
    queryFn: () => fetchTickets({ companyId: params.companyId }),
    enabled: !!params.companyId && activeTab === "tickets",
  });

  const applications = restAppsData?.results || [];
  const tickets = ticketsData?.data?.results || [];
  const isLoading = activeTab === "apps" ? isAppsLoading : isTicketsLoading;
  const pageRefresh = usePageRefresh(() => activeTab === "apps" ? refetchApps() : refetchTickets());

  const bg = isDark ? "#0D1117" : "#F5F7FF";
  const cardBg = isDark ? "#161B27" : "#FFFFFF";
  const borderColor = isDark ? "#2D3748" : "#E8EDF5";
  const textColor = isDark ? "#E8EAF0" : "#1A1D2E";
  const labelColor = isDark ? "#8B95A9" : "#6B7280";

  const currentTargetProvider = cloneTarget?.applicationProvider || cloneTarget?.provider || "";
  const isSameProvider = Boolean(
    selectedProvider &&
    currentTargetProvider &&
    selectedProvider.trim().toLowerCase() === currentTargetProvider.trim().toLowerCase()
  );

  const filteredProviders = useMemo(() => {
    const query = providerSearch.trim().toLowerCase();
    const list = [...PROVIDER_OPTIONS];
    if (currentTargetProvider && !list.some((p) => p.toLowerCase() === currentTargetProvider.toLowerCase())) {
      list.unshift(currentTargetProvider);
    }
    if (!query) return list;
    return list.filter((p) => p.toLowerCase().includes(query));
  }, [providerSearch, currentTargetProvider]);

  // Real-time duplicate check whenever selectedProvider changes
  useEffect(() => {
    if (!cloneTarget || !selectedProvider) {
      setDuplicateInfo(null);
      setIsCheckingDuplicate(false);
      return;
    }

    let isCancelled = false;
    const timer = setTimeout(async () => {
      setIsCheckingDuplicate(true);
      try {
        const mobile = (cloneTarget.customerContact || cloneTarget.contact || cloneTarget.customerPhone || "").trim();
        const pan = (cloneTarget.customerPAN || cloneTarget.pan || cloneTarget.customerPan || "").trim().toUpperCase();
        const appId = cloneTarget.applicationId || cloneTarget.id || cloneTarget.customer_application_id;
        const customerId = cloneTarget.customerId || cloneTarget.customer_id;

        const bodyData = {
          customerId: customerId ? Number(customerId) : undefined,
          mobile: mobile || undefined,
          pan: pan || undefined,
          providers: [selectedProvider.trim()],
          excludeApplicationId: appId ? Number(appId) : undefined,
        };

        const res = await coreApi.post("/check-duplicate-application", bodyData, {
          headers: { companyid: String(params.companyId) },
        });

        if (!isCancelled) {
          if (res.data?.data?.isDuplicate) {
            setDuplicateInfo(res.data.data);
          } else {
            setDuplicateInfo(null);
          }
        }
      } catch (err: any) {
        if (!isCancelled) {
          if (err?.response?.data?.data?.isDuplicate) {
            setDuplicateInfo(err.response.data.data);
          }
        }
      } finally {
        if (!isCancelled) {
          setIsCheckingDuplicate(false);
        }
      }
    }, 300);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [cloneTarget, selectedProvider, params.companyId]);

  const handleOpenClone = (app: any) => {
    setCloneTarget(app);
    setSelectedProvider(app.applicationProvider || app.provider || PROVIDER_OPTIONS[0]);
    setProviderSearch("");
    const rawAmt = sanitizeAmount(app.applicationAmount || app.loanAmount);
    setCloneAmount(rawAmt || "500000");
    setCloneTenure(String(app.applicationTenure || "5"));
    setCloneLoanType(app.loanType || "personal loan");
    setCloneLoanCategory(app.loanCategory === "secured" ? "secured" : "unsecured");
    setCloneError(null);
    setCloneSuccessMsg(null);
    setDuplicateInfo(null);
  };

  const handleEditInFullForm = (app: any) => {
    setCloneTarget(null);
    setSelectedAppForView(null);
    router.push({
      pathname: "/create-application",
      params: {
        companyId: String(params.companyId),
        partnerName: params.companyName,
        customerId: String(app.customerId || app.customer_id),
        applicationId: String(app.applicationId || app.applicationNumber),
        editMode: "true",
      },
    });
  };

  const handleExecuteCloneOrUpdate = async () => {
    if (!cloneTarget || !selectedProvider) return;

    if (duplicateInfo?.isDuplicate) {
      setCloneError(
        duplicateInfo.message ||
          `An application with lender "${selectedProvider}" already exists for this customer within 30 days.`
      );
      return;
    }

    const cleanAmt = sanitizeAmount(cloneAmount);
    const numAmount = Number(cleanAmt);
    if (!numAmount || numAmount <= 0) {
      setCloneError("Please enter a valid loan amount.");
      return;
    }

    setIsCloning(true);
    setCloneError(null);
    setCloneSuccessMsg(null);

    const appId = cloneTarget.applicationId || cloneTarget.customer_application_id || cloneTarget.id;

    try {
      if (isSameProvider) {
        // CASE 1: In-Place Update (Same lender)
        const updatePayload = {
          applicationId: Number(appId),
          amount: numAmount,
          tenure: Number(cloneTenure) || 5,
          provider: selectedProvider,
          loan_type: cloneLoanType,
          loanType: cloneLoanType,
          loan_category: cloneLoanCategory,
          loanCategory: cloneLoanCategory,
          lead_type: cloneTarget.leadType || cloneTarget.lead_type || null,
          leadType: cloneTarget.leadType || cloneTarget.lead_type || null,
          case_type: cloneTarget.caseType || cloneTarget.case_type || "fresh",
          caseType: cloneTarget.caseType || cloneTarget.case_type || "fresh",
          company_id: Number(params.companyId),
          companyId: Number(params.companyId),
        };

        let updated = false;
        try {
          await coreApi.patch(`/update-application/${appId}`, updatePayload, {
            headers: { companyid: String(params.companyId) },
          });
          updated = true;
        } catch (patchErr: any) {
          if (patchErr?.response?.status === 409) {
            const errData = patchErr.response?.data;
            if (errData?.data?.isDuplicate) setDuplicateInfo(errData.data);
            throw new Error(errData?.message || `Duplicate application detected for ${selectedProvider}.`);
          }
          await coreApi.post("/update-application", updatePayload, {
            headers: { companyid: String(params.companyId) },
          });
          updated = true;
        }

        setCloneSuccessMsg(`Application #${cloneTarget.applicationNumber || appId} updated successfully!`);
      } else {
        // CASE 2: Clone with New Lender
        const appNo = generateApplicationNumber();
        const clonePayload = {
          application_no: appNo,
          customer_id: Number(cloneTarget.customerId || cloneTarget.customer_id),
          customerId: Number(cloneTarget.customerId || cloneTarget.customer_id),
          provider: selectedProvider,
          amount: numAmount,
          loan_type: cloneLoanType,
          loanType: cloneLoanType,
          loan_category: cloneLoanCategory,
          loanCategory: cloneLoanCategory,
          lead_type: cloneTarget.leadType || cloneTarget.lead_type || null,
          leadType: cloneTarget.leadType || cloneTarget.lead_type || null,
          tenure: Number(cloneTenure) || 5,
          case_type: cloneTarget.caseType || cloneTarget.case_type || "fresh",
          company_id: Number(params.companyId),
          companyId: Number(params.companyId),
          source: "lendgrid",
        };

        let createdAppId: any = null;
        try {
          const createRes = await coreApi.post("/create-application", clonePayload, {
            headers: { companyid: String(params.companyId) },
          });
          createdAppId = createRes?.data?.data?.applicationId || createRes?.data?.data?.id;
        } catch (createErr: any) {
          if (createErr?.response?.status === 409) {
            const errData = createErr.response?.data;
            if (errData?.data?.isDuplicate) setDuplicateInfo(errData.data);
            throw new Error(
              errData?.message ||
                `An application with lender "${selectedProvider}" already exists for this customer within 30 days.`
            );
          }
          throw createErr;
        }

        if (createdAppId) {
          await coreApi
            .post(
              "/create-loan-tracking",
              {
                customer_application_id: createdAppId,
                status: "submitted",
                company_id: Number(params.companyId),
              },
              { headers: { companyid: String(params.companyId) } }
            )
            .catch(() => {});

          if (appId && Number(appId) !== Number(createdAppId)) {
            await coreApi
              .post(
                "/clone-application-documents",
                {
                  sourceApplicationId: Number(appId),
                  targetApplicationId: Number(createdAppId),
                  company_id: Number(params.companyId),
                },
                { headers: { companyid: String(params.companyId) } }
              )
              .catch(() => {});
          }
        }

        setCloneSuccessMsg(`Application #${appNo} cloned to ${selectedProvider} successfully!`);
      }

      queryClient.invalidateQueries({ queryKey: ["customer-applications"] });
      refetchApps();

      setTimeout(() => {
        setCloneTarget(null);
        setCloneSuccessMsg(null);
      }, 1400);
    } catch (err: any) {
      setCloneError(getPrettyError(err) || err.message || "Failed to process application. Please try again.");
    } finally {
      setIsCloning(false);
    }
  };

  const renderAppCard = ({ item }: { item: any }) => {
    const rawStatus = (item.loanStatus || item.status || "submitted").toLowerCase();
    const statusCfg = STATUS_CONFIG[rawStatus] || { color: "#3B82F6", bg: "rgba(59, 130, 246, 0.12)" };
    const applicantName = item.customerName || item.applicantName || "Unknown Applicant";
    const appId = item.applicationNumber || item.applicationId || "—";
    const amount = item.applicationAmount ? Number(item.applicationAmount) : (item.loanAmount || 0);
    const loanType = item.loanType || "Personal Loan";
    const provider = item.applicationProvider || "—";
    const appDate = item.applicationDate || item.createdAt;

    return (
      <View
        style={{
          backgroundColor: cardBg,
          borderRadius: 18,
          padding: 16,
          marginBottom: 12,
          borderWidth: 1,
          borderColor,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDark ? 0.3 : 0.05,
          shadowRadius: 8,
          elevation: 2,
        }}
      >
        {/* Top: Customer name + status badge */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={{ color: textColor, fontWeight: "700", fontSize: 16 }} numberOfLines={1}>
              {applicantName}
            </Text>
            <Text style={{ color: labelColor, fontSize: 12, marginTop: 2 }}>
              #{appId} • {loanType}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: statusCfg.bg,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: `${statusCfg.color}30`,
            }}
          >
            <Text style={{ color: statusCfg.color, fontSize: 11, fontWeight: "700", textTransform: "capitalize" }}>
              {item.loanStatus || item.status || "Submitted"}
            </Text>
          </View>
        </View>

        {/* Middle: Amount & Lender */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            backgroundColor: isDark ? "#0D1117" : "#F8FAFF",
            padding: 12,
            borderRadius: 12,
            marginVertical: 6,
          }}
        >
          <View>
            <Text style={{ color: labelColor, fontSize: 11 }}>Loan Amount</Text>
            <Text style={{ color: "#6366F1", fontSize: 15, fontWeight: "800", marginTop: 2 }}>
              {formatCurrency(amount)}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ color: labelColor, fontSize: 11 }}>Lender / Provider</Text>
            <Text style={{ color: textColor, fontSize: 13, fontWeight: "600", marginTop: 2 }}>
              {provider}
            </Text>
          </View>
        </View>

        {/* Bottom: Date + Action Buttons */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
          <Text style={{ color: labelColor, fontSize: 11 }}>
            Date: {formatDate(appDate)}
          </Text>

          <View style={{ flexDirection: "row", gap: 8 }}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setSelectedAppForView(item)}
              style={{
                backgroundColor: "#6366F115",
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 8,
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
              }}
            >
              <Ionicons name="eye-outline" size={14} color="#6366F1" />
              <Text style={{ color: "#6366F1", fontSize: 12, fontWeight: "700" }}>View</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => handleOpenClone(item)}
              style={{
                backgroundColor: "#F59E0B15",
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 8,
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
              }}
            >
              <Ionicons name="copy-outline" size={14} color="#F59E0B" />
              <Text style={{ color: "#F59E0B", fontSize: 12, fontWeight: "700" }}>Clone / Edit</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  const renderTicketCard = ({ item }: { item: TicketItem }) => {
    const rawStatus = (item.ticketStatus || "pending").toLowerCase();
    const statusCfg = STATUS_CONFIG[rawStatus] || { color: "#F59E0B", bg: "rgba(245, 158, 11, 0.12)" };
    return (
      <View
        style={{
          backgroundColor: cardBg,
          borderRadius: 16,
          padding: 16,
          marginBottom: 12,
          borderWidth: 1,
          borderColor,
        }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8 }}>
          <Text style={{ color: textColor, fontWeight: "700", fontSize: 16 }}>
            {item.customerName || "Unknown"}
          </Text>
          <View style={{ backgroundColor: statusCfg.bg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }}>
            <Text style={{ color: statusCfg.color, fontSize: 12, fontWeight: "600", textTransform: "capitalize" }}>
              {item.ticketStatus || "Pending"}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
          <View>
            <Text style={{ color: labelColor, fontSize: 12 }}>Ticket ID</Text>
            <Text style={{ color: textColor, fontSize: 14, fontWeight: "600" }}>#{item.ticketId}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ color: labelColor, fontSize: 12 }}>Provider</Text>
            <Text style={{ color: textColor, fontSize: 14, fontWeight: "600" }}>{item.applicationProvider || "—"}</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <LinearGradient
        colors={isDark ? ["#060818", "#0D1117"] : ["#EEF2FF", "#F5F7FF"]}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Header */}
      <View style={{ paddingHorizontal: 20, paddingTop: 60, paddingBottom: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
          <Pressable onPress={() => router.back()} style={{ paddingRight: 16 }}>
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </Pressable>
          <Text style={{ color: textColor, fontSize: 20, fontWeight: "800" }}>
            Partner Details
          </Text>
        </View>

        {/* Partner Info Banner */}
        <View style={{ backgroundColor: cardBg, padding: 18, borderRadius: 18, borderWidth: 1, borderColor }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={{ color: textColor, fontSize: 18, fontWeight: "800" }}>
                {params.companyName}
              </Text>
              <View style={{ flexDirection: "row", marginTop: 6, gap: 10, alignItems: "center" }}>
                {params.companyId ? (
                  <Text style={{ color: labelColor, fontSize: 12, fontFamily: Platform.OS === "ios" ? "Courier" : "monospace" }}>
                    ID: #{params.companyId}
                  </Text>
                ) : null}
                <Text style={{ color: labelColor, fontSize: 12 }}>•</Text>
                <Text style={{ color: "#22C55E", fontSize: 12, fontWeight: "700", textTransform: "capitalize" }}>
                  KYC: {params.kycStatus || "Approved"}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                router.push({
                  pathname: "/create-application",
                  params: {
                    companyId: String(params.companyId),
                    partnerName: params.companyName,
                  },
                });
              }}
              style={{
                backgroundColor: "#6366F1",
                paddingVertical: 9,
                paddingHorizontal: 14,
                borderRadius: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                shadowColor: "#6366F1",
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.3,
                shadowRadius: 4,
                elevation: 3,
              }}
            >
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700" }}>Submit App</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Tabs */}
      <View style={{ flexDirection: "row", paddingHorizontal: 20, marginBottom: 12 }}>
        <Pressable
          onPress={() => setActiveTab("apps")}
          style={{
            flex: 1,
            paddingVertical: 12,
            alignItems: "center",
            borderBottomWidth: 2,
            borderBottomColor: activeTab === "apps" ? "#6366F1" : "transparent",
          }}
        >
          <Text style={{ color: activeTab === "apps" ? "#6366F1" : labelColor, fontWeight: "700", fontSize: 14 }}>
            Applications ({applications.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab("tickets")}
          style={{
            flex: 1,
            paddingVertical: 12,
            alignItems: "center",
            borderBottomWidth: 2,
            borderBottomColor: activeTab === "tickets" ? "#6366F1" : "transparent",
          }}
        >
          <Text style={{ color: activeTab === "tickets" ? "#6366F1" : labelColor, fontWeight: "700", fontSize: 14 }}>
            Tickets ({tickets.length})
          </Text>
        </Pressable>
      </View>

      {/* Content */}
      <View style={{ flex: 1, paddingHorizontal: 20 }}>
        {isLoading ? (
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
            <ActivityIndicator size="large" color="#6366F1" />
          </View>
        ) : activeTab === "apps" ? (
          <FlatList
            data={applications}
            keyExtractor={(i: any, idx) => String(i.applicationId || i._id || idx)}
            renderItem={renderAppCard}
            contentContainerStyle={{ paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
            refreshControl={pageRefresh}
            ListEmptyComponent={
              <View style={{ alignItems: "center", paddingVertical: 40, borderStyle: "dashed", borderWidth: 1, borderColor, borderRadius: 16, marginTop: 10 }}>
                <Ionicons name="document-text-outline" size={44} color={labelColor} style={{ opacity: 0.5, marginBottom: 10 }} />
                <Text style={{ color: textColor, fontSize: 16, fontWeight: "700" }}>No Applications Yet</Text>
                <Text style={{ color: labelColor, fontSize: 12, marginTop: 4, textAlign: "center", paddingHorizontal: 30 }}>
                  No loan applications submitted for this partner yet.
                </Text>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    router.push({
                      pathname: "/create-application",
                      params: {
                        companyId: String(params.companyId),
                        partnerName: params.companyName,
                      },
                    });
                  }}
                  style={{
                    backgroundColor: "#6366F1",
                    paddingVertical: 8,
                    paddingHorizontal: 16,
                    borderRadius: 10,
                    marginTop: 16,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Ionicons name="add" size={16} color="#FFFFFF" />
                  <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700" }}>Create First Application</Text>
                </TouchableOpacity>
              </View>
            }
          />
        ) : (
          <FlatList
            data={tickets}
            keyExtractor={(i: any) => String(i.ticketId || i.id)}
            renderItem={renderTicketCard}
            contentContainerStyle={{ paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
            refreshControl={pageRefresh}
            ListEmptyComponent={
              <Text style={{ color: labelColor, textAlign: "center", marginTop: 40 }}>
                No tickets found for this partner.
              </Text>
            }
          />
        )}
      </View>

      {/* ── View Application Details Modal ── */}
      <Modal
        visible={!!selectedAppForView}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectedAppForView(null)}
      >
        <View style={{ flex: 1, backgroundColor: bg }}>
          {selectedAppForView && (
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
              showsVerticalScrollIndicator={false}
            >
              {/* Modal Top Bar */}
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <View>
                  <Text style={{ color: textColor, fontSize: 20, fontWeight: "800" }}>
                    Application Details
                  </Text>
                  <Text style={{ color: labelColor, fontSize: 12, marginTop: 2 }}>
                    Complete loan & applicant information
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setSelectedAppForView(null)}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#E2E8F0",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="close" size={20} color={textColor} />
                </TouchableOpacity>
              </View>

              {/* Status and Action Strip */}
              <View
                style={{
                  backgroundColor: cardBg,
                  borderRadius: 16,
                  padding: 16,
                  borderWidth: 1,
                  borderColor,
                  marginBottom: 16,
                }}
              >
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 12 }}>
                  <View style={{ backgroundColor: "#6366F120", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                    <Text style={{ color: "#6366F1", fontWeight: "700", fontSize: 13 }}>
                      #{selectedAppForView.applicationNumber || selectedAppForView.applicationId}
                    </Text>
                  </View>
                  <View style={{ backgroundColor: "#22C55E20", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                    <Text style={{ color: "#22C55E", fontWeight: "700", fontSize: 13, textTransform: "capitalize" }}>
                      {selectedAppForView.loanStatus || selectedAppForView.status || "Submitted"}
                    </Text>
                  </View>
                  {selectedAppForView.leadType && (
                    <View style={{ backgroundColor: "#8B5CF620", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                      <Text style={{ color: "#8B5CF6", fontWeight: "700", fontSize: 13, textTransform: "capitalize" }}>
                        {selectedAppForView.leadType}
                      </Text>
                    </View>
                  )}
                </View>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    const target = selectedAppForView;
                    setSelectedAppForView(null);
                    handleOpenClone(target);
                  }}
                  style={{
                    backgroundColor: "#F59E0B",
                    paddingVertical: 10,
                    borderRadius: 10,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                  }}
                >
                  <Ionicons name="copy-outline" size={16} color="#FFFFFF" />
                  <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700" }}>Clone / Edit Application</Text>
                </TouchableOpacity>
              </View>

              {/* Customer Information Card */}
              <View style={{ backgroundColor: cardBg, borderRadius: 16, padding: 18, borderWidth: 1, borderColor, marginBottom: 16 }}>
                <Text style={{ color: "#6366F1", fontSize: 15, fontWeight: "800", marginBottom: 14 }}>
                  Customer Information
                </Text>
                <View style={{ gap: 12 }}>
                  <DetailRow label="Full Name" value={selectedAppForView.customerName || selectedAppForView.applicantName || "—"} textColor={textColor} labelColor={labelColor} />
                  <DetailRow label="Email" value={selectedAppForView.customerEmail || "—"} textColor={textColor} labelColor={labelColor} />
                  <DetailRow label="Contact Number" value={selectedAppForView.customerContact || "—"} textColor={textColor} labelColor={labelColor} />
                  <DetailRow label="PAN Number" value={selectedAppForView.customerPAN || "—"} textColor={textColor} labelColor={labelColor} />
                  <DetailRow label="Designation" value={selectedAppForView.customerDesignation || "—"} textColor={textColor} labelColor={labelColor} />
                  <DetailRow
                    label="Location"
                    value={`${selectedAppForView.customerLocation || "—"}${selectedAppForView.customerState ? `, ${selectedAppForView.customerState}` : ""}`}
                    textColor={textColor}
                    labelColor={labelColor}
                  />
                </View>
              </View>

              {/* Loan Details Card */}
              <View style={{ backgroundColor: cardBg, borderRadius: 16, padding: 18, borderWidth: 1, borderColor, marginBottom: 16 }}>
                <Text style={{ color: "#22C55E", fontSize: 15, fontWeight: "800", marginBottom: 14 }}>
                  Loan Details
                </Text>
                <View style={{ gap: 12 }}>
                  <DetailRow label="Loan Amount" value={formatCurrency(selectedAppForView.applicationAmount || selectedAppForView.loanAmount)} textColor="#6366F1" labelColor={labelColor} isBold />
                  <DetailRow label="Loan Type" value={selectedAppForView.loanType || "—"} textColor={textColor} labelColor={labelColor} />
                  <DetailRow label="Category" value={selectedAppForView.loanCategory || "—"} textColor={textColor} labelColor={labelColor} />
                  <DetailRow label="Tenure" value={`${selectedAppForView.applicationTenure || "5"} Years`} textColor={textColor} labelColor={labelColor} />
                  <DetailRow label="Lender / Provider" value={selectedAppForView.applicationProvider || "—"} textColor={textColor} labelColor={labelColor} isBold />
                </View>
              </View>

              {/* Timeline Card */}
              <View style={{ backgroundColor: cardBg, borderRadius: 16, padding: 18, borderWidth: 1, borderColor, marginBottom: 16 }}>
                <Text style={{ color: "#06B6D4", fontSize: 15, fontWeight: "800", marginBottom: 14 }}>
                  Timeline
                </Text>
                <View style={{ gap: 12 }}>
                  <DetailRow label="Application Date" value={formatDate(selectedAppForView.applicationDate || selectedAppForView.createdAt)} textColor={textColor} labelColor={labelColor} />
                  <DetailRow label="Current Status" value={selectedAppForView.loanStatus || selectedAppForView.status || "Submitted"} textColor={textColor} labelColor={labelColor} />
                </View>
              </View>

              {/* Channel Partner Card */}
              <View style={{ backgroundColor: cardBg, borderRadius: 16, padding: 18, borderWidth: 1, borderColor, marginBottom: 16 }}>
                <Text style={{ color: "#8B5CF6", fontSize: 15, fontWeight: "800", marginBottom: 14 }}>
                  Channel Partner
                </Text>
                <View style={{ gap: 12 }}>
                  <DetailRow label="Partner Name" value={params.companyName || "—"} textColor={textColor} labelColor={labelColor} />
                  <DetailRow label="Company ID" value={params.companyId ? `#${params.companyId}` : "—"} textColor={textColor} labelColor={labelColor} />
                  <DetailRow label="Referral Code" value={selectedAppForView.referralCode || "Default Partner Referral"} textColor={textColor} labelColor={labelColor} />
                </View>
              </View>
            </ScrollView>
          )}
        </View>
      </Modal>

      {/* ── Clone / Edit Modal ── */}
      <Modal
        visible={!!cloneTarget}
        animationType="slide"
        transparent
        onRequestClose={() => setCloneTarget(null)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.65)", justifyContent: "flex-end" }}>
          <View
            style={{
              backgroundColor: cardBg,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              paddingTop: 12,
              paddingBottom: Platform.OS === "ios" ? 34 : 20,
              paddingHorizontal: 20,
              maxHeight: "92%",
            }}
          >
            {/* Grab Handle */}
            <View
              style={{
                width: 44,
                height: 4,
                borderRadius: 2,
                backgroundColor: borderColor,
                alignSelf: "center",
                marginBottom: 14,
              }}
            />

            {/* Modal Header */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={{ color: textColor, fontSize: 18, fontWeight: "800" }}>
                  Clone or Update Application
                </Text>
                <Text style={{ color: labelColor, fontSize: 12, marginTop: 2 }}>
                  App #{cloneTarget?.applicationNumber || cloneTarget?.applicationId} • {cloneTarget?.customerName || cloneTarget?.applicantName}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setCloneTarget(null)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#E2E8F0",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="close" size={18} color={textColor} />
              </TouchableOpacity>
            </View>

            {/* Success Message Banner */}
            {cloneSuccessMsg && (
              <View
                style={{
                  backgroundColor: "rgba(16, 185, 129, 0.15)",
                  borderWidth: 1,
                  borderColor: "rgba(16, 185, 129, 0.3)",
                  padding: 12,
                  borderRadius: 12,
                  marginBottom: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                <Text style={{ color: "#10B981", fontSize: 13, fontWeight: "700", flex: 1 }}>
                  {cloneSuccessMsg}
                </Text>
              </View>
            )}

            {/* Error Message Banner */}
            {cloneError && (
              <View
                style={{
                  backgroundColor: "rgba(239, 68, 68, 0.12)",
                  borderWidth: 1,
                  borderColor: "rgba(239, 68, 68, 0.3)",
                  padding: 12,
                  borderRadius: 12,
                  marginBottom: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Ionicons name="alert-circle" size={18} color="#EF4444" />
                <Text style={{ color: "#EF4444", fontSize: 12, fontWeight: "600", flex: 1 }}>
                  {cloneError}
                </Text>
              </View>
            )}

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Customer Quick Summary Strip */}
              <View
                style={{
                  backgroundColor: isDark ? "#0D1117" : "#F8FAFC",
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor,
                  marginBottom: 14,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={{ color: textColor, fontSize: 13, fontWeight: "700" }} numberOfLines={1}>
                    {cloneTarget?.customerName || cloneTarget?.applicantName || "Customer"}
                  </Text>
                  <Text style={{ color: labelColor, fontSize: 11, marginTop: 1 }}>
                    {cloneTarget?.customerContact || cloneTarget?.contact || "No Contact"} • PAN: {cloneTarget?.customerPAN || cloneTarget?.pan || "—"}
                  </Text>
                </View>
                <View
                  style={{
                    backgroundColor: "#6366F115",
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: 6,
                  }}
                >
                  <Text style={{ color: "#6366F1", fontSize: 11, fontWeight: "700" }}>
                    Current: {currentTargetProvider || "None"}
                  </Text>
                </View>
              </View>

              {/* Mode Explanation Banner (Same Lender vs Different Lender) */}
              <View
                style={{
                  backgroundColor: isSameProvider ? "rgba(16, 185, 129, 0.12)" : "rgba(99, 102, 241, 0.12)",
                  borderWidth: 1,
                  borderColor: isSameProvider ? "rgba(16, 185, 129, 0.3)" : "rgba(99, 102, 241, 0.3)",
                  padding: 12,
                  borderRadius: 12,
                  marginBottom: 14,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <Ionicons
                    name={isSameProvider ? "checkmark-circle-outline" : "copy-outline"}
                    size={16}
                    color={isSameProvider ? "#10B981" : "#6366F1"}
                  />
                  <Text
                    style={{
                      color: isSameProvider ? "#10B981" : "#6366F1",
                      fontSize: 12,
                      fontWeight: "800",
                      textTransform: "uppercase",
                      letterSpacing: 0.5,
                    }}
                  >
                    {isSameProvider ? "In-Place Application Update" : "Clone to New Lender"}
                  </Text>
                </View>
                <Text style={{ color: textColor, fontSize: 12, lineHeight: 17, opacity: 0.9 }}>
                  {isSameProvider
                    ? `Selected lender matches current lender. Submitting will update Application #${cloneTarget?.applicationNumber || cloneTarget?.applicationId} directly without generating a duplicate application.`
                    : `Selected lender differs from current lender. Submitting will generate a fresh application for ${selectedProvider} while preserving the existing application.`}
                </Text>
              </View>

              {/* Real-time Duplicate Alert */}
              {duplicateInfo?.isDuplicate && (
                <View
                  style={{
                    backgroundColor: "rgba(239, 68, 68, 0.12)",
                    borderWidth: 1,
                    borderColor: "rgba(239, 68, 68, 0.3)",
                    padding: 12,
                    borderRadius: 12,
                    marginBottom: 14,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <Ionicons name="warning" size={16} color="#EF4444" />
                    <Text style={{ color: "#EF4444", fontSize: 12, fontWeight: "800" }}>
                      Duplicate Application Warning
                    </Text>
                  </View>
                  <Text style={{ color: textColor, fontSize: 12, lineHeight: 17 }}>
                    {duplicateInfo.message ||
                      `An application with ${selectedProvider} was already submitted for this customer within the last 30 days.`}
                  </Text>
                </View>
              )}

              {/* Edit in Full Form Option */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => handleEditInFullForm(cloneTarget)}
                style={{
                  backgroundColor: isDark ? "#1F2937" : "#EEF2FF",
                  padding: 14,
                  borderRadius: 12,
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexDirection: "row",
                  borderWidth: 1,
                  borderColor: isDark ? "#374151" : "#C7D2FE",
                  marginBottom: 16,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Feather name="edit-3" size={16} color="#6366F1" />
                  <View>
                    <Text style={{ color: "#6366F1", fontSize: 13, fontWeight: "700" }}>
                      Edit in Full Multi-Step Form
                    </Text>
                    <Text style={{ color: labelColor, fontSize: 11 }}>
                      Open full application form to edit all applicant documents & details
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#6366F1" />
              </TouchableOpacity>

              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 14 }}>
                <View style={{ flex: 1, height: 1, backgroundColor: borderColor }} />
                <Text style={{ color: labelColor, fontSize: 11, paddingHorizontal: 10, fontWeight: "700" }}>
                  OR ADJUST QUICK FIELDS
                </Text>
                <View style={{ flex: 1, height: 1, backgroundColor: borderColor }} />
              </View>

              {/* 1. Lender / Provider Selector */}
              <View style={{ marginBottom: 16 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <Text style={{ color: textColor, fontSize: 13, fontWeight: "700" }}>
                    Select Lender / Provider
                  </Text>
                  {isCheckingDuplicate && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <ActivityIndicator size="small" color="#6366F1" />
                      <Text style={{ color: labelColor, fontSize: 11 }}>Checking...</Text>
                    </View>
                  )}
                </View>

                {/* Lender Search Bar */}
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: isDark ? "#0D1117" : "#F8FAFC",
                    borderWidth: 1,
                    borderColor,
                    borderRadius: 10,
                    paddingHorizontal: 10,
                    marginBottom: 10,
                    height: 38,
                  }}
                >
                  <Ionicons name="search" size={14} color={labelColor} style={{ marginRight: 6 }} />
                  <TextInput
                    placeholder="Search bank / lender..."
                    placeholderTextColor={labelColor}
                    value={providerSearch}
                    onChangeText={setProviderSearch}
                    style={{ flex: 1, color: textColor, fontSize: 12, paddingVertical: 0 }}
                  />
                  {providerSearch ? (
                    <TouchableOpacity onPress={() => setProviderSearch("")}>
                      <Ionicons name="close-circle" size={14} color={labelColor} />
                    </TouchableOpacity>
                  ) : null}
                </View>

                {/* Horizontal Lender Pills */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: "row" }}>
                  {filteredProviders.map((prov) => {
                    const isSelected = selectedProvider === prov;
                    const isOriginal = prov.toLowerCase() === currentTargetProvider.toLowerCase();
                    return (
                      <TouchableOpacity
                        key={prov}
                        activeOpacity={0.8}
                        onPress={() => setSelectedProvider(prov)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                          borderRadius: 10,
                          backgroundColor: isSelected
                            ? isSameProvider
                              ? "#10B981"
                              : "#6366F1"
                            : isDark
                            ? "#0D1117"
                            : "#F1F5F9",
                          borderWidth: 1,
                          borderColor: isSelected
                            ? isSameProvider
                              ? "#10B981"
                              : "#6366F1"
                            : borderColor,
                          marginRight: 8,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        {isSelected && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
                        <Text
                          style={{
                            color: isSelected ? "#FFFFFF" : textColor,
                            fontSize: 12,
                            fontWeight: isSelected ? "700" : "500",
                          }}
                        >
                          {prov}
                        </Text>
                        {isOriginal && (
                          <View
                            style={{
                              backgroundColor: isSelected ? "rgba(255,255,255,0.25)" : "rgba(99,102,241,0.15)",
                              paddingHorizontal: 5,
                              paddingVertical: 1,
                              borderRadius: 4,
                            }}
                          >
                            <Text
                              style={{
                                color: isSelected ? "#FFFFFF" : "#6366F1",
                                fontSize: 9,
                                fontWeight: "800",
                              }}
                            >
                              Current
                            </Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* 2. Loan Amount & Quick Chips */}
              <View style={{ marginBottom: 16 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <Text style={{ color: textColor, fontSize: 13, fontWeight: "700" }}>
                    Loan Amount
                  </Text>
                  <Text style={{ color: "#6366F1", fontSize: 13, fontWeight: "800" }}>
                    {formatCurrency(cloneAmount || 0)}
                  </Text>
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: isDark ? "#0D1117" : "#F8FAFF",
                    borderWidth: 1,
                    borderColor,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    marginBottom: 8,
                  }}
                >
                  <Text style={{ color: labelColor, fontSize: 15, fontWeight: "700", marginRight: 6 }}>
                    ₹
                  </Text>
                  <TextInput
                    value={cloneAmount}
                    onChangeText={setCloneAmount}
                    keyboardType="numeric"
                    placeholder="Enter amount"
                    placeholderTextColor={labelColor}
                    style={{
                      flex: 1,
                      color: textColor,
                      fontSize: 14,
                      fontWeight: "700",
                      paddingVertical: 10,
                    }}
                  />
                </View>

                {/* Amount Quick Presets */}
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {AMOUNT_PRESETS.map((preset) => {
                    const isSelected = Number(cloneAmount) === preset.value;
                    return (
                      <TouchableOpacity
                        key={preset.label}
                        onPress={() => setCloneAmount(String(preset.value))}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 8,
                          backgroundColor: isSelected ? "#6366F120" : isDark ? "#0D1117" : "#F1F5F9",
                          borderWidth: 1,
                          borderColor: isSelected ? "#6366F1" : borderColor,
                        }}
                      >
                        <Text
                          style={{
                            color: isSelected ? "#6366F1" : textColor,
                            fontSize: 11,
                            fontWeight: isSelected ? "700" : "500",
                          }}
                        >
                          {preset.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 3. Loan Type */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ color: textColor, fontSize: 13, fontWeight: "700", marginBottom: 8 }}>
                  Loan Type
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: "row" }}>
                  {LOAN_TYPES.map((lt) => {
                    const isSelected = cloneLoanType.toLowerCase() === lt.value.toLowerCase();
                    return (
                      <TouchableOpacity
                        key={lt.value}
                        onPress={() => setCloneLoanType(lt.value)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                          borderRadius: 10,
                          backgroundColor: isSelected ? "#6366F1" : isDark ? "#0D1117" : "#F1F5F9",
                          borderWidth: 1,
                          borderColor: isSelected ? "#6366F1" : borderColor,
                          marginRight: 8,
                        }}
                      >
                        <Text
                          style={{
                            color: isSelected ? "#FFFFFF" : textColor,
                            fontSize: 12,
                            fontWeight: isSelected ? "700" : "500",
                          }}
                        >
                          {lt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* 4. Loan Category (Secured / Unsecured) */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ color: textColor, fontSize: 13, fontWeight: "700", marginBottom: 8 }}>
                  Loan Category
                </Text>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <TouchableOpacity
                    onPress={() => setCloneLoanCategory("unsecured")}
                    style={{
                      flex: 1,
                      paddingVertical: 9,
                      borderRadius: 10,
                      alignItems: "center",
                      backgroundColor: cloneLoanCategory === "unsecured" ? "#6366F1" : isDark ? "#0D1117" : "#F1F5F9",
                      borderWidth: 1,
                      borderColor: cloneLoanCategory === "unsecured" ? "#6366F1" : borderColor,
                    }}
                  >
                    <Text
                      style={{
                        color: cloneLoanCategory === "unsecured" ? "#FFFFFF" : textColor,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      Unsecured
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setCloneLoanCategory("secured")}
                    style={{
                      flex: 1,
                      paddingVertical: 9,
                      borderRadius: 10,
                      alignItems: "center",
                      backgroundColor: cloneLoanCategory === "secured" ? "#6366F1" : isDark ? "#0D1117" : "#F1F5F9",
                      borderWidth: 1,
                      borderColor: cloneLoanCategory === "secured" ? "#6366F1" : borderColor,
                    }}
                  >
                    <Text
                      style={{
                        color: cloneLoanCategory === "secured" ? "#FFFFFF" : textColor,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      Secured
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* 5. Tenure */}
              <View style={{ marginBottom: 20 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <Text style={{ color: textColor, fontSize: 13, fontWeight: "700" }}>
                    Tenure (Years)
                  </Text>
                  <Text style={{ color: "#6366F1", fontSize: 12, fontWeight: "700" }}>
                    {cloneTenure} Years
                  </Text>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: "row" }}>
                  {TENURE_PRESETS.map((yr) => {
                    const isSelected = cloneTenure === yr;
                    return (
                      <TouchableOpacity
                        key={yr}
                        onPress={() => setCloneTenure(yr)}
                        style={{
                          width: 44,
                          paddingVertical: 8,
                          borderRadius: 10,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: isSelected ? "#6366F1" : isDark ? "#0D1117" : "#F1F5F9",
                          borderWidth: 1,
                          borderColor: isSelected ? "#6366F1" : borderColor,
                          marginRight: 8,
                        }}
                      >
                        <Text
                          style={{
                            color: isSelected ? "#FFFFFF" : textColor,
                            fontSize: 12,
                            fontWeight: isSelected ? "700" : "500",
                          }}
                        >
                          {yr}y
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Execute Button */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleExecuteCloneOrUpdate}
                disabled={isCloning || duplicateInfo?.isDuplicate}
                style={{
                  backgroundColor: duplicateInfo?.isDuplicate
                    ? "#9CA3AF"
                    : isSameProvider
                    ? "#10B981"
                    : "#F59E0B",
                  paddingVertical: 14,
                  borderRadius: 12,
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "row",
                  gap: 8,
                  marginBottom: 10,
                  opacity: duplicateInfo?.isDuplicate ? 0.6 : 1,
                }}
              >
                {isCloning ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons
                      name={isSameProvider ? "checkmark-circle" : "copy-outline"}
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>
                      {duplicateInfo?.isDuplicate
                        ? "Duplicate Application Exists"
                        : isSameProvider
                        ? "Update Application Details"
                        : `Clone Application to ${selectedProvider}`}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              {/* Cancel Button */}
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setCloneTarget(null)}
                style={{
                  paddingVertical: 10,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 10,
                }}
              >
                <Text style={{ color: labelColor, fontSize: 13, fontWeight: "600" }}>
                  Cancel
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function DetailRow({
  label,
  value,
  textColor,
  labelColor,
  isBold = false,
}: {
  label: string;
  value: string;
  textColor: string;
  labelColor: string;
  isBold?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
      <Text style={{ color: labelColor, fontSize: 12, flex: 1 }}>{label}</Text>
      <Text
        style={{
          color: textColor,
          fontSize: 13,
          fontWeight: isBold ? "800" : "600",
          flex: 1.5,
          textAlign: "right",
        }}
      >
        {value}
      </Text>
    </View>
  );
}
