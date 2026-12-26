import { useAppConfig } from "@/contexts/ConfigContext";
import { startMobileSession } from "@/apis/config/mobileSession";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { Snackbar, useTheme } from "react-native-paper";

import TurnstileCaptcha from "@/components/login_Signup/TurnstileCaptcha";
import { useSignUp, useLogin } from "@/hooks/useAuth";
import { restApi } from "@/apis/config/axiosConfig";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setGraphqlAuthToken } from "@/apis/config/graphql_Notification_Client";
import { decodeJwt } from "@/lib/utils/utils";
import { signUpSchema, SignUpSchemaType } from "@/lib/validators/signup.schema";
import { COLORS } from "@/styles/theme/tokens";

const BRAND = COLORS.primary;

const isOmsOrEmployeeCode = (code: string) =>
  /^(OMS-|F2-|F3-|INT-|F0\d+)/i.test(code.trim());

export default function SignUp() {
  const { refreshConfig } = useAppConfig();
  const pageRefresh = usePageRefresh(() => {
    setCaptchaToken(null);
    setCaptchaRefreshKey(k => k + 1);
    return refreshConfig();
  });
  const router = useRouter();
  const params = useLocalSearchParams<{
    ref?: string | string[];
    type?: string | string[];
    c_name?: string | string[];
    email?: string | string[];
    name?: string | string[];
  }>();
  const scrollRef = useRef<KeyboardAwareScrollView>(null);
  const theme = useTheme();
  const isDark = theme.dark;

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const { mutateAsync: signUp, isPending } = useSignUp();
  const { mutateAsync: loginMutation, isPending: isLoginPending } = useLogin();

  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [snackbarType, setSnackbarType] = useState<"error" | "success">("error");

  const showError = (msg: string) => {
    setSnackbarType("error");
    setSnackbarMessage(msg);
    setSnackbarVisible(true);
  };

  const showSuccess = (msg: string) => {
    setSnackbarType("success");
    setSnackbarMessage(msg);
    setSnackbarVisible(true);
  };

  const readParam = (value?: string | string[]) =>
    Array.isArray(value) ? value[0] || "" : value || "";

  const emailParam = readParam(params.email);
  const nameParam = (
    readParam(params.name) ||
    readParam((params as any).fullName) ||
    readParam((params as any).full_name)
  ).trim();
  const isGoogleSignup = Boolean(emailParam);

  const generatePassword = (name: string) => {
    if (!name) return "";
    const firstName = name.split(" ")[0] || "";
    const capitalizedFirst = firstName.charAt(0).toUpperCase() + firstName.slice(1);
    const randomNumber = Math.floor(1000 + Math.random() * 9000); // 4 digit random number
    return `${capitalizedFirst}@${randomNumber}`;
  };

  const initialPassword = isGoogleSignup ? generatePassword(nameParam) : "";

  const [formData, setFormData] = useState<SignUpSchemaType>({
    role: "AGGREGATOR_ADMIN",
    fullName: nameParam,
    email: emailParam,
    companyName: "",
    hasRegisteredBusiness: true,
    userType: "aggregator",
    password: initialPassword,
    confirmPassword: initialPassword,
    contact: "",
    agreeToTerms: true,
    referralCode: "",
    referralType: "",
    parentCompanyName: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaRefreshKey, setCaptchaRefreshKey] = useState(0);

  const referralCodeFromParams = readParam(params.ref).trim();
  const referralTypeFromParams = readParam(params.type).trim().toLowerCase();
  const parentCompanyNameFromParams = (
    readParam(params.c_name) ||
    readParam((params as any).company_name) ||
    readParam((params as any).companyName)
  ).trim();

  useEffect(() => {
    if (referralCodeFromParams) {
      const isOms = isOmsOrEmployeeCode(referralCodeFromParams);
      const isMember = !isOms && (
        referralTypeFromParams === "member" || 
        (Boolean(parentCompanyNameFromParams) && referralTypeFromParams !== "partner")
      );
      AsyncStorage.multiSet([
        ["referralCode", referralCodeFromParams],
        ["referralType", referralTypeFromParams || ""],
        ["parentCompanyName", parentCompanyNameFromParams || ""],
      ]).catch(() => {});
      setFormData((prev) => ({
        ...prev,
        fullName: prev.fullName || nameParam,
        referralCode: referralCodeFromParams,
        referralType: referralTypeFromParams,
        parentCompanyName: parentCompanyNameFromParams,
        companyName: isMember ? (parentCompanyNameFromParams || prev.companyName) : prev.companyName,
        role: isMember ? "AGGREGATOR_MEMBER" : "AGGREGATOR_ADMIN",
      }));
    } else {
      // Fallback: check stored referral code from deferred deep link / clipboard / initial url
      Promise.all([
        AsyncStorage.getItem("referralCode"),
        AsyncStorage.getItem("referralType"),
        AsyncStorage.getItem("parentCompanyName"),
      ]).then(([storedRef, storedType, storedCName]) => {
        if (storedRef) {
          const isOms = isOmsOrEmployeeCode(storedRef);
          const isMember = !isOms && (
            storedType?.toLowerCase() === "member" || 
            (Boolean(storedCName) && storedType?.toLowerCase() !== "partner")
          );
          setFormData((prev) => ({
            ...prev,
            referralCode: storedRef,
            referralType: storedType || "",
            parentCompanyName: storedCName || "",
            companyName: isMember ? (storedCName || prev.companyName) : prev.companyName,
            role: isMember ? "AGGREGATOR_MEMBER" : "AGGREGATOR_ADMIN",
          }));
        }
      }).catch(() => {});
    }
  }, [referralCodeFromParams, referralTypeFromParams, parentCompanyNameFromParams, nameParam]);

  const activeRef = (formData.referralCode || referralCodeFromParams).trim();
  const activeType = (formData.referralType || referralTypeFromParams).trim().toLowerCase();
  const activeParentCompany = (formData.parentCompanyName || parentCompanyNameFromParams).trim();

  const isReferralSignup = Boolean(activeRef);
  const isOmsReferral = isOmsOrEmployeeCode(activeRef);
  const isMemberInvite = !isOmsReferral && (
    activeType === "member" || 
    (Boolean(activeParentCompany) && activeType !== "partner")
  );
  const isPartnerReferral = Boolean(activeRef) && !isMemberInvite;

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      role: isMemberInvite ? "AGGREGATOR_MEMBER" : "AGGREGATOR_ADMIN",
    }));
  }, [isMemberInvite]);

  const handleChange = <K extends keyof SignUpSchemaType>(
    key: K,
    value: SignUpSchemaType[K],
  ) => {
    setFormData((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "fullName" && next.hasRegisteredBusiness === false) {
        next.companyName = typeof value === "string" ? value : "";
      }
      if (key === "hasRegisteredBusiness") {
        if (value === false) {
          next.companyName = prev.fullName || "";
        } else if (value === true && prev.companyName === prev.fullName) {
          next.companyName = "";
        }
      }
      return next;
    });
    setErrors((prev) => ({ ...prev, [key as string]: "" }));
  };

  const handleSubmit = async () => {
    if (isMemberInvite && !activeRef) {
      showError("Team invite link is missing the referral code. Please ask your admin to share the link again.");
      return;
    }

    // For Member Invite, Freelancer, or Apple/Google signup, auto-fill company name to bypass requirement
    const dataToValidate = { ...formData };
    if (isMemberInvite) {
      dataToValidate.role = "AGGREGATOR_MEMBER";
      dataToValidate.companyName = activeParentCompany || dataToValidate.parentCompanyName || "Partner Company";
    } else if (dataToValidate.hasRegisteredBusiness === false) {
      dataToValidate.companyName = dataToValidate.fullName || "User";
    } else if (isGoogleSignup && !dataToValidate.referralCode && (!dataToValidate.companyName || dataToValidate.companyName.trim() === "")) {
      dataToValidate.companyName = `${dataToValidate.fullName || "User"}'s Account`;
    }

    const result = signUpSchema.safeParse(dataToValidate);

    if (!result.success) {
      const errObj: Record<string, string> = {};
      result.error.issues.forEach((issue) => {
        errObj[issue.path[0] as string] = issue.message;
      });
      setErrors(errObj);
      scrollRef.current?.scrollToPosition(0, 0, true);
      return;
    }

    if (!captchaToken) {
      showError("Please verify that you are not a bot.");
      scrollRef.current?.scrollToEnd(true);
      return;
    }

    try {
      const { confirmPassword, ...apiData } = result.data;
      const isFreelancer = formData.hasRegisteredBusiness === false;
      const resolvedCompany = isMemberInvite
        ? (activeParentCompany || `${apiData.fullName}'s Agency`)
        : isFreelancer
          ? apiData.fullName
          : apiData.companyName;

      const payload = {
        username: apiData.fullName,
        email: apiData.email.toLowerCase(),
        password: apiData.password,
        role: isMemberInvite ? "AGGREGATOR_MEMBER" : "AGGREGATOR_ADMIN",
        companyName: resolvedCompany,
        hasRegisteredBusiness: isMemberInvite ? undefined : !isFreelancer,
        aggregatorType: "CHANNEL_PARTNER",
        isOmsEnabled: true,
        fixedCommissionPercent: 0.75,
        contact: apiData.contact,
        referralCode: activeRef ? activeRef.toUpperCase() : undefined,
        captchaToken,
      };

      const response = await signUp(payload);

      if (!response?.success) {
        showError(response?.message || "Signup failed");
        setCaptchaToken(null);
        setCaptchaRefreshKey((k) => k + 1);
        scrollRef.current?.scrollToEnd(true);
        return;
      }

      // Clear pending referral storage once registration succeeds so future signups don't inherit stale codes
      await AsyncStorage.multiRemove([
        "referralCode",
        "referralType",
        "parentCompanyName",
      ]).catch(() => {});

      const companyId = response.companyId;

      if (!isMemberInvite && !companyId) {
        throw new Error("Aggregator profile not created");
      }

      // Create Company (REST Api) - Non-blocking (Skip if registering as member)
      if (!isMemberInvite) {
        try {
          const companyRes = await restApi.post("/companies", {
            name: resolvedCompany || `${apiData.fullName}'s Agency`,
            email: apiData.email,
            contactNumber: apiData.contact,
            companyId,
          });

          if (companyRes.status !== 200 && companyRes.status !== 201) {
            console.warn("Company creation failed:", companyRes.data);
            showError("Account created but company profile sync failed. Please contact support.");
          }
        } catch (companyError) {
          console.error("Company creation error:", companyError);
          showError("Secondary server unavailable. Account created locally.");
        }
      }

      if (isMemberInvite) {
        showSuccess("Team member registered successfully!");
        setTimeout(() => {
          router.replace("/signin");
        }, 1200);
        return;
      }

      // Auto-login
      const loginResponse = await loginMutation({
        email: payload.email,
        password: payload.password,
        captchaToken: "", // Empty token signals auto-login
      });

      if (!loginResponse?.success) {
        showError(loginResponse?.message || "Unable to login. Please try logging in manually.");
        setTimeout(() => {
          router.replace("/signin");
        }, 1200);
        return;
      }

      const token = loginResponse?.access_token;
      if (token) {
        await startMobileSession(token, loginResponse.refresh_token, "partner");
        setGraphqlAuthToken(token);

        const decoded = decodeJwt(token);
        const role = decoded?.role;

        const companyIdValue =
          decoded?.companyId ??
          decoded?.company_id ??
          decoded?.company?.id ??
          decoded?.company?.companyId ??
          decoded?.user?.companyId ??
          decoded?.data?.companyId ??
          decoded?.tenant?.companyId ??
          companyId; // Fallback to the one created during signup
          
        if (companyIdValue) {
          await AsyncStorage.setItem("companyId", String(companyIdValue));
          await AsyncStorage.setItem("selectedCompanyId", String(companyIdValue)); // Ensure it's selected
        }

        const userIdValue =
          decoded?.userId ??
          decoded?.id ??
          decoded?.sub ??
          decoded?.salesUserId ??
          decoded?.user_id;
        if (userIdValue) {
          await AsyncStorage.setItem("userId", String(userIdValue));
        }

        // Explicitly set authSource and userType to override any previous state
        const isAggregatorMember = role === "aggregator_member" || role === "AGGREGATOR_MEMBER";
        const isAggregatorAdmin = role === "aggregator_admin" || role === "AGGREGATOR_ADMIN";
        
        let userType = "sales";
        if (isAggregatorAdmin) {
          userType = "aggregator";
        } else if (isAggregatorMember) {
          userType = "sales";
        }

        await AsyncStorage.setItem("userType", userType);
        await AsyncStorage.setItem("authSource", isAggregatorMember ? "oms" : "user");

        showSuccess("Account created successfully!");
        
        setTimeout(() => {
          if (role === "aggregator_admin" || role === "AGGREGATOR_ADMIN") {
            router.replace("/(tab)/dashboard");
          } else if (role === "aggregator_member" || role === "AGGREGATOR_MEMBER") {
            router.replace("/(tab)/applications");
          } else {
            router.replace("/(tab)/dashboard");
          }
        }, 1200);
      } else {
        throw new Error("No token returned from login");
      }

    } catch (error: any) {
      showError(error?.message || "Signup failed");
      setCaptchaToken(null);
      setCaptchaRefreshKey((k) => k + 1);
      scrollRef.current?.scrollToEnd(true);
    }
  };

  // ─── Dynamic theme colors ────────────────────────────────────────────────
  const bg = isDark ? "#0D1117" : "#F5F6FA";
  const cardBg = isDark ? "#161B27" : "#FFFFFF";
  const inputBg = isDark ? "#1C2333" : "#F0F2F8";
  const inputBorder = isDark ? "#2D3748" : "#E2E6F0";
  const inputText = isDark ? "#E8EAF0" : "#1A1D2E";
  const placeholderText = isDark ? "#4A5568" : "#9DA3B4";
  const labelText = isDark ? "#8B95A9" : "#6B7280";

  const inputStyle = {
    backgroundColor: inputBg,
    borderColor: inputBorder,
    borderWidth: 1.5,
    borderRadius: 14,
    color: inputText,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
  };

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor={bg}
        translucent={false}
      />

      {/* Back button */}
      <TouchableOpacity
        onPress={() => router.back()}
        style={{
          position: "absolute",
          top: 44,
          left: 20,
          zIndex: 9999,
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          padding: 8,
        }}
      >
        <Ionicons
          name="chevron-back"
          size={20}
          color={isDark ? "#8B95A9" : "#6B7280"}
        />
        <Text style={{ color: isDark ? "#8B95A9" : "#6B7280", fontSize: 14, fontWeight: "600" }}>
          Back
        </Text>
      </TouchableOpacity>

      <KeyboardAwareScrollView refreshControl={pageRefresh}
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 80 }}
        enableOnAndroid
        keyboardShouldPersistTaps="handled"
        extraScrollHeight={24}
        extraHeight={120}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingHorizontal: 24, paddingTop: 96, paddingBottom: 32 }}>

          {/* ── Header ── */}
          <View style={{ alignItems: "center", marginBottom: 32 }}>
            <View
              style={{
                width: 72,
                height: 72,
                borderRadius: 22,
                backgroundColor: isDark ? "#1C2333" : "#EEF2FF",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 14,
                shadowColor: BRAND,
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: isDark ? 0.3 : 0.1,
                shadowRadius: 16,
                elevation: 8,
              }}
            >
              <Image
                source={
                  isDark
                    ? require("@/assets/images/logo.png")
                    : require("@/assets/images/logo_blue.png")
                }
                style={{ width: 48, height: 48 }}
                resizeMode="contain"
              />
            </View>
            <Text
              style={{
                fontSize: 26,
                fontWeight: "800",
                color: isDark ? "#FFFFFF" : "#1A1D2E",
                letterSpacing: -0.5,
                marginBottom: 6,
              }}
            >
              Create Account
            </Text>
            <Text style={{ fontSize: 14, color: labelText }}>
              {isReferralSignup
                ? "You're joining via referral link"
                : "Start your journey with LendGrid"}
            </Text>
          </View>

          {/* ── Context Banners (Identical to Web) ── */}
          {isMemberInvite && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: isDark ? "rgba(99,102,241,0.15)" : "#EEF2FF",
                borderRadius: 16,
                padding: 14,
                marginBottom: 20,
                gap: 12,
                borderWidth: 1,
                borderColor: isDark ? "rgba(99,102,241,0.3)" : "#C7D2FE",
              }}
            >
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  backgroundColor: isDark ? "rgba(99,102,241,0.25)" : "#E0E7FF",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="people" size={20} color="#6366F1" />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                  <Text
                    style={{
                      color: "#6366F1",
                      fontSize: 11,
                      fontWeight: "800",
                      letterSpacing: 0.8,
                      textTransform: "uppercase",
                    }}
                  >
                    Team Member Invitation
                  </Text>
                  {Boolean(activeRef) && (
                    <View
                      style={{
                        backgroundColor: isDark ? "rgba(99,102,241,0.25)" : "#E0E7FF",
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                        borderRadius: 10,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: "700", color: "#6366F1" }}>
                        Code: {activeRef.toUpperCase()}
                      </Text>
                    </View>
                  )}
                </View>
                <Text
                  style={{
                    color: isDark ? "#E2E8F0" : "#1E293B",
                    fontSize: 13,
                    marginTop: 3,
                    lineHeight: 18,
                  }}
                >
                  You are joining{" "}
                  <Text style={{ fontWeight: "700", color: "#6366F1" }}>
                    {activeParentCompany || "Aggregator Agency"}
                  </Text>{" "}
                  as an internal team member.
                </Text>
              </View>
            </View>
          )}

          {isOmsReferral && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: isDark ? "rgba(168,85,247,0.15)" : "#FAF5FF",
                borderRadius: 16,
                padding: 14,
                marginBottom: 20,
                gap: 12,
                borderWidth: 1,
                borderColor: isDark ? "rgba(168,85,247,0.3)" : "#E9D5FF",
              }}
            >
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  backgroundColor: isDark ? "rgba(168,85,247,0.25)" : "#F3E8FF",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="business" size={20} color="#A855F7" />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    color: "#A855F7",
                    fontSize: 11,
                    fontWeight: "800",
                    letterSpacing: 0.8,
                    textTransform: "uppercase",
                  }}
                >
                  OMS Staff Referral ({activeRef})
                </Text>
                <Text
                  style={{
                    color: isDark ? "#E2E8F0" : "#1E293B",
                    fontSize: 13,
                    marginTop: 3,
                    lineHeight: 18,
                  }}
                >
                  Enter your firm name below to register as an independent Channel Partner.
                </Text>
              </View>
            </View>
          )}

          {isPartnerReferral && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: isDark ? "rgba(59,130,246,0.15)" : "#EFF6FF",
                borderRadius: 16,
                padding: 14,
                marginBottom: 20,
                gap: 12,
                borderWidth: 1,
                borderColor: isDark ? "rgba(59,130,246,0.3)" : "#BFDBFE",
              }}
            >
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  backgroundColor: isDark ? "rgba(59,130,246,0.25)" : "#DBEAFE",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="business" size={20} color="#3B82F6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    color: "#3B82F6",
                    fontSize: 11,
                    fontWeight: "800",
                    letterSpacing: 0.8,
                    textTransform: "uppercase",
                  }}
                >
                  Partner Referral ({activeRef})
                </Text>
                <Text
                  style={{
                    color: isDark ? "#E2E8F0" : "#1E293B",
                    fontSize: 13,
                    marginTop: 3,
                    lineHeight: 18,
                  }}
                >
                  Referred by partner code{" "}
                  <Text style={{ fontWeight: "700", color: "#3B82F6" }}>
                    {activeRef}
                  </Text>
                  . Enter your company name to establish your agency portal.
                </Text>
              </View>
            </View>
          )}

          {/* ── Form Card ── */}
          <View
            style={{
              backgroundColor: cardBg,
              borderRadius: 24,
              padding: 22,
              shadowColor: isDark ? "#000000" : "#6366F1",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: isDark ? 0.5 : 0.08,
              shadowRadius: 20,
              elevation: 8,
              borderWidth: isDark ? 1 : 0,
              borderColor: isDark ? "#2D3748" : "transparent",
            }}
          >
            {/* 1. Registered Company vs Freelancer Selector */}
            {!isMemberInvite && !isGoogleSignup && (
              <View style={{ marginBottom: 16 }}>
                <FieldLabel label="Do you have a registered company?" labelText={labelText} />
                <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => handleChange("hasRegisteredBusiness", true)}
                    style={{
                      flex: 1,
                      padding: 12,
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderColor: formData.hasRegisteredBusiness !== false ? BRAND : (isDark ? "#2D3748" : "#E2E8F0"),
                      backgroundColor: formData.hasRegisteredBusiness !== false ? (isDark ? "rgba(99,102,241,0.15)" : "#EFF6FF") : "transparent",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <View
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 9,
                        borderWidth: 2,
                        borderColor: formData.hasRegisteredBusiness !== false ? BRAND : placeholderText,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {formData.hasRegisteredBusiness !== false && (
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: BRAND }} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: "700", fontSize: 13, color: formData.hasRegisteredBusiness !== false ? BRAND : inputText }}>
                        Yes, Company
                      </Text>
                      <Text style={{ fontSize: 11, color: placeholderText, marginTop: 2 }}>
                        Firm, Pvt Ltd, LLP
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => handleChange("hasRegisteredBusiness", false)}
                    style={{
                      flex: 1,
                      padding: 12,
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderColor: formData.hasRegisteredBusiness === false ? BRAND : (isDark ? "#2D3748" : "#E2E8F0"),
                      backgroundColor: formData.hasRegisteredBusiness === false ? (isDark ? "rgba(99,102,241,0.15)" : "#EFF6FF") : "transparent",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <View
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 9,
                        borderWidth: 2,
                        borderColor: formData.hasRegisteredBusiness === false ? BRAND : placeholderText,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {formData.hasRegisteredBusiness === false && (
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: BRAND }} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: "700", fontSize: 13, color: formData.hasRegisteredBusiness === false ? BRAND : inputText }}>
                        No, Freelancer
                      </Text>
                      <Text style={{ fontSize: 11, color: placeholderText, marginTop: 2 }}>
                        Individual Partner
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* 2. Company Name / Notice */}
            {isMemberInvite ? (
              activeParentCompany ? (
                <View style={{ marginBottom: 16 }}>
                  <FieldLabel label="Joining Company" labelText={labelText} />
                  <TextInput
                    editable={false}
                    style={[inputStyle, { opacity: 0.8, color: BRAND, fontWeight: "700" }]}
                    value={activeParentCompany}
                  />
                </View>
              ) : null
            ) : !isGoogleSignup ? (
              formData.hasRegisteredBusiness !== false ? (
                <View style={{ marginBottom: 16 }}>
                  <FieldLabel label="Company / Firm Name" labelText={labelText} required />
                  <TextInput
                    placeholder="e.g. Acme Financial Services"
                    placeholderTextColor={placeholderText}
                    style={inputStyle}
                    value={formData.companyName}
                    onChangeText={(v) => handleChange("companyName", v)}
                  />
                  {errors.companyName ? (
                    <Text style={styles.errorText}>{errors.companyName}</Text>
                  ) : null}
                </View>
              ) : (
                <View
                  style={{
                    marginBottom: 16,
                    padding: 12,
                    borderRadius: 12,
                    backgroundColor: isDark ? "rgba(30,41,59,0.7)" : "#F1F5F9",
                    borderWidth: 1,
                    borderColor: isDark ? "rgba(51,65,85,0.6)" : "#E2E8F0",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Text style={{ fontSize: 16 }}>ℹ️</Text>
                  <Text style={{ flex: 1, fontSize: 12, color: labelText, lineHeight: 17 }}>
                    Your account will be onboarded under your full name. Business verification documents (like GST & Incorporation certificate) will not be required.
                  </Text>
                </View>
              )
            ) : null}

            {/* 3. Referral Code - Visible for independent channel partners */}
            {!isMemberInvite && (
              <View style={{ marginBottom: 16 }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", rowGap: 4, marginBottom: 6 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Ionicons name="pricetag-outline" size={14} color={BRAND} />
                    <Text style={{ fontSize: 12, fontWeight: "600", color: labelText, letterSpacing: 0.6, textTransform: "uppercase" }}>
                      Referral Code (optional)
                    </Text>
                  </View>
                  {isReferralSignup && (
                    <View style={{ backgroundColor: isDark ? "rgba(99,102,241,0.2)" : "#EEF2FF", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, borderWidth: 1, borderColor: isDark ? "rgba(99,102,241,0.4)" : "#C7D2FE" }}>
                      <Text style={{ fontSize: 10, fontWeight: "700", color: BRAND }}>Applied from link</Text>
                    </View>
                  )}
                </View>
                <TextInput
                  placeholder="e.g. AG-XXXXXX, OMS-XXXXXX or F2-369-XXX"
                  placeholderTextColor={placeholderText}
                  autoCapitalize="characters"
                  style={[
                    inputStyle,
                    { fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" },
                    isReferralSignup && { opacity: 0.85, backgroundColor: isDark ? "#1C2436" : "#F3F4F6" }
                  ]}
                  value={formData.referralCode}
                  onChangeText={(v) => handleChange("referralCode", v.toUpperCase())}
                  editable={!referralCodeFromParams}
                />
                {errors.referralCode ? (
                  <Text style={styles.errorText}>{errors.referralCode}</Text>
                ) : null}
                <Text style={{ fontSize: 11, color: placeholderText, marginTop: 4 }}>
                  If you have a partner, OMS staff or employee code, enter it here.
                </Text>
              </View>
            )}

            {/* 4. Full Name + Phone Number (2 cols) */}
            <View style={{ flexDirection: "row", gap: 12, marginBottom: 16 }}>
              {!isGoogleSignup && (
                <View style={{ flex: 1 }}>
                  <FieldLabel label="Full Name" labelText={labelText} required />
                  <TextInput
                    placeholder="e.g. John Doe"
                    placeholderTextColor={placeholderText}
                    style={inputStyle}
                    value={formData.fullName}
                    onChangeText={(v) => handleChange("fullName", v)}
                  />
                  {errors.fullName ? (
                    <Text style={styles.errorText}>{errors.fullName}</Text>
                  ) : null}
                </View>
              )}
              <View style={{ flex: 1 }}>
                <FieldLabel label="Phone Number" labelText={labelText} />
                <TextInput
                  placeholder="9876543210"
                  placeholderTextColor={placeholderText}
                  keyboardType="phone-pad"
                  style={inputStyle}
                  value={formData.contact}
                  onChangeText={(v) => handleChange("contact", v)}
                />
                {errors.contact ? (
                  <Text style={styles.errorText}>{errors.contact}</Text>
                ) : null}
              </View>
            </View>

            {/* 5. Email Address */}
            {!isGoogleSignup && (
              <View style={{ marginBottom: 16 }}>
                <FieldLabel label="Email Address" labelText={labelText} required />
                <TextInput
                  placeholder="abc@company.com"
                  placeholderTextColor={placeholderText}
                  keyboardType="email-address"
                  style={inputStyle}
                  value={formData.email}
                  onChangeText={(v) => handleChange("email", v)}
                  autoCapitalize="none"
                />
                {errors.email ? (
                  <Text style={styles.errorText}>{errors.email}</Text>
                ) : null}
              </View>
            )}

            {/* 6. Password & Confirm Password */}
            {!isGoogleSignup && (
              <>
                <View style={{ marginBottom: 16 }}>
                  <FieldLabel label="Set Password" labelText={labelText} required />
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      backgroundColor: inputBg,
                      borderColor: inputBorder,
                      borderWidth: 1.5,
                      borderRadius: 14,
                    }}
                  >
                    <TextInput
                      placeholder="Create a strong password"
                      placeholderTextColor={placeholderText}
                      secureTextEntry={!showPassword}
                      style={{
                        flex: 1,
                        paddingHorizontal: 16,
                        paddingVertical: 14,
                        fontSize: 15,
                        color: inputText,
                      }}
                      value={formData.password}
                      onChangeText={(v) => handleChange("password", v)}
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      style={{ paddingHorizontal: 14, paddingVertical: 4 }}
                    >
                      <Ionicons
                        name={showPassword ? "eye-off-outline" : "eye-outline"}
                        size={20}
                        color={labelText}
                      />
                    </TouchableOpacity>
                  </View>
                  {errors.password ? (
                    <Text style={styles.errorText}>{errors.password}</Text>
                  ) : null}
                </View>

                <View style={{ marginBottom: 16 }}>
                  <FieldLabel label="Confirm Password" labelText={labelText} required />
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      backgroundColor: inputBg,
                      borderColor: inputBorder,
                      borderWidth: 1.5,
                      borderRadius: 14,
                    }}
                  >
                    <TextInput
                      placeholder="Re-enter your password"
                      placeholderTextColor={placeholderText}
                      secureTextEntry={!showConfirmPassword}
                      style={{
                        flex: 1,
                        paddingHorizontal: 16,
                        paddingVertical: 14,
                        fontSize: 15,
                        color: inputText,
                      }}
                      value={formData.confirmPassword}
                      onChangeText={(v) => handleChange("confirmPassword", v)}
                    />
                    <TouchableOpacity
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                      style={{ paddingHorizontal: 14, paddingVertical: 4 }}
                    >
                      <Ionicons
                        name={showConfirmPassword ? "eye-off-outline" : "eye-outline"}
                        size={20}
                        color={labelText}
                      />
                    </TouchableOpacity>
                  </View>
                  {errors.confirmPassword ? (
                    <Text style={styles.errorText}>{errors.confirmPassword}</Text>
                  ) : null}
                </View>
              </>
            )}

            {/* ── CAPTCHA ── */}
            <View style={{ marginTop: 20, alignItems: "center" }}>
              <TurnstileCaptcha
                theme={isDark ? "dark" : "light"}
                refreshKey={captchaRefreshKey}
                onToken={(t) => setCaptchaToken(t)}
              />
              {!captchaToken ? (
                <Text style={{ color: labelText, fontSize: 12, marginTop: 6 }}>
                  Please complete verification to continue
                </Text>
              ) : null}
            </View>

            {/* ── Create Account Button ── */}
            <TouchableOpacity
              style={[
                {
                  backgroundColor: BRAND,
                  borderRadius: 14,
                  paddingVertical: 16,
                  alignItems: "center",
                  marginTop: 20,
                  shadowColor: BRAND,
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.4,
                  shadowRadius: 12,
                  elevation: 8,
                },
                (isPending || isLoginPending || !captchaToken) && { opacity: 0.6 },
              ]}
              disabled={isPending || isLoginPending || !captchaToken}
              onPress={handleSubmit}
            >
              {isPending || isLoginPending ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700" }}>
                    Creating account...
                  </Text>
                </View>
              ) : (
                <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "700", letterSpacing: 0.3 }}>
                  Create Account
                </Text>
              )}
            </TouchableOpacity>

            {/* ── Sign In Link ── */}
            <TouchableOpacity
              onPress={() => router.push("/signin")}
              style={{ marginTop: 20, alignItems: "center" }}
            >
              <Text style={{ color: labelText, fontSize: 14 }}>
                Already have an account?{" "}
                <Text style={{ color: BRAND, fontWeight: "700" }}>Sign in</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAwareScrollView>

      {/* ── Snackbar ── */}
      <View
        style={{
          position: "absolute",
          top: 120,
          left: 20,
          right: 20,
          alignItems: "center",
          zIndex: 999,
        }}
      >
        <Snackbar
          visible={snackbarVisible}
          onDismiss={() => setSnackbarVisible(false)}
          duration={2800}
          style={{
            backgroundColor:
              snackbarType === "success"
                ? isDark ? "#14532D" : "#F0FDF4"
                : isDark ? "#2D1B1B" : "#FEF2F2",
            borderRadius: 12,
            borderWidth: 1,
            borderColor:
              snackbarType === "success"
                ? isDark ? "#166534" : "#BBF7D0"
                : isDark ? "#7F1D1D" : "#FECACA",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons
              name={snackbarType === "success" ? "checkmark-circle" : "alert-circle"}
              size={16}
              color={
                snackbarType === "success"
                  ? isDark ? "#4ADE80" : "#16A34A"
                  : isDark ? "#FC8181" : "#EF4444"
              }
            />
            <Text
              style={{
                color:
                  snackbarType === "success"
                    ? isDark ? "#4ADE80" : "#15803D"
                    : isDark ? "#FC8181" : "#DC2626",
                fontWeight: "600",
                fontSize: 13,
                flex: 1,
              }}
            >
              {snackbarMessage}
            </Text>
          </View>
        </Snackbar>
      </View>
    </View>
  );
}

function FieldLabel({ label, labelText, required }: { label: string; labelText: string; required?: boolean }) {
  return (
    <Text
      style={{
        color: labelText,
        fontSize: 12,
        fontWeight: "600",
        letterSpacing: 0.6,
        textTransform: "uppercase",
        marginBottom: 8,
      }}
    >
      {label} {required ? <Text style={{ color: "#6366F1", fontWeight: "700" }}>*</Text> : null}
    </Text>
  );
}

const styles = StyleSheet.create({
  errorText: {
    color: "#EF4444",
    fontSize: 12,
    marginTop: 4,
    marginBottom: 4,
    marginLeft: 4,
  },
});
