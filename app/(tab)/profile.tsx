import { usePageRefresh } from "@/hooks/usePageRefresh";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Buffer } from "buffer";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  TouchableOpacity,
  View,
} from "react-native";
import { Snackbar, Text, useTheme } from "react-native-paper";

import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import { useProfileSaving, type ProfileSaving } from "@/components/ui/profile/useProfileSaving";
import { updateField } from "@/redux/features/profileSlice";
import { RootState } from "@/redux/store";
import { useDispatch, useSelector } from "react-redux";

import BankingTab from "@/components/ui/profile/BankingTab";
import BusinessTab from "@/components/ui/profile/BusinessTab";
import KYCTab from "@/components/ui/profile/KYCTab";
import ProfileTab from "@/components/ui/profile/ProfileTab";

import { MasterProfileSchema } from "@/lib/validators/ProfileMasterSchema";
import { yupResolver } from "@hookform/resolvers/yup";
import { FormProvider, useForm } from "react-hook-form";

import {
  useAggregatorDetails,
} from "@/hooks/useAggregator";
import { useProfile, useUpdateUser } from "@/hooks/useAuth";

function capitalizeName(name?: string) {
  if (!name) return "";
  return name
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function splitName(fullName?: string) {
  if (!fullName) return { firstName: "", lastName: "" };
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts.shift() ?? "";
  const lastName = parts.join(" ");
  return {
    firstName: capitalizeName(firstName),
    lastName: capitalizeName(lastName),
  };
}

const decodeJwt = (token: string | null) => {
  if (!token) return null;
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(Buffer.from(padded, "base64").toString("utf-8"));
  } catch {
    return null;
  }
};

const firstDefined = (...values: any[]) =>
  values.find((value) => value !== undefined && value !== null && value !== "");

const getOmsProfileValues = (claims: any, storedUser: any) => {
  const username = firstDefined(
    claims?.username,
    claims?.name,
    claims?.fullName,
    claims?.user?.username,
    claims?.user?.name,
    claims?.data?.username,
    storedUser?.username,
    storedUser?.name,
  );
  const { firstName, lastName } = splitName(username);

  return {
    firstName: capitalizeName(firstDefined(claims?.firstName, claims?.first_name, firstName)),
    lastName: capitalizeName(firstDefined(claims?.lastName, claims?.last_name, lastName)),
    email: firstDefined(
      claims?.email,
      claims?.user?.email,
      claims?.data?.email,
      storedUser?.email,
    ),
    phone: String(
      firstDefined(
        claims?.contact,
        claims?.phone,
        claims?.mobile,
        claims?.user?.contact,
        claims?.user?.phone,
        claims?.data?.contact,
        storedUser?.contact,
        storedUser?.phone,
        "",
      ),
    ),
    status: String(
      firstDefined(
        claims?.status,
        claims?.user?.status,
        claims?.data?.status,
        storedUser?.status,
        "ACTIVE",
      ),
    ).toUpperCase(),
    avatar: null,
  };
};

// -------- helpers: backend url <-> RHF file object --------
const urlToFile = (v: any) => {
  if (!v) return null;
  if (typeof v === "string") return { uri: v };
  if (typeof v?.uri === "string") return v;
  return null;
};

const normalizeDocsFromBackend = (docs: any) => ({
  aadhaarFront: urlToFile(docs?.aadhaarFront),
  aadhaarBack: urlToFile(docs?.aadhaarBack),
  panCard: urlToFile(docs?.panCard),
  gstCertificate: urlToFile(docs?.gstCertificate),
  incorporationCertificate: urlToFile(docs?.incorporationCertificate),
  bankStatement: urlToFile(docs?.bankStatement),
  cancelledCheque: urlToFile(docs?.cancelledCheque),
  addressProof: urlToFile(docs?.addressProof),
  // authorizedSignatory: urlToFile(docs?.authorizedSignatory),
});

const fieldLabel = (field: string) => field === "username" ? "name" : field === "contact" ? "phone" :
  field.replace(/([A-Z])/g, " $1").toLowerCase();

function SaveIndicator({ saving }: { saving: ProfileSaving }) {
  const { colors } = useTheme();
  const { state, files } = saving;
  const stages = Object.values(files);
  const fileError = stages.includes("error");
  const failed = !!state.failed.length || fileError;
  const busy = state.pending || stages.includes("uploading") || stages.includes("saving");
  const invalid = state.invalid[0];
  const color = failed || invalid ? colors.error : colors.onSecondaryContainer;
  const message = state.failed.length ? "Not saved · " + state.failed.map(fieldLabel).join(", ")
    : fileError ? "File not saved"
    : invalid ? "Check " + fieldLabel(invalid) + " · not saved"
    : busy ? (stages.includes("uploading") ? "Uploading…" : "Saving…")
    : state.saved ? "All changes saved" : "Changes save automatically";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48,
      backgroundColor: colors.secondaryContainer, paddingHorizontal: 18, paddingVertical: 4 }}>
      {busy && !failed && !invalid ? <ActivityIndicator size="small" color={color} /> :
        <Ionicons name={failed || invalid ? "alert-circle-outline" : state.saved ? "checkmark-circle" : "cloud-outline"} size={20} color={color} />}
      <Text style={{ flex: 1, color, fontWeight: "600" }} accessibilityLiveRegion="polite">{message}</Text>
      {failed && <TouchableOpacity accessibilityRole="button" style={{ padding: 12 }} onPress={saving.retry}>
        <Text style={{ color: colors.primary, fontWeight: "700" }}>Retry</Text>
      </TouchableOpacity>}
    </View>
  );
}

export default function ProfileScreen() {
  const pageRefresh = usePageRefresh(async () => {
    if (isEditMode || saving.state.pending || saving.state.failed.length ||
        saving.state.invalid.length || Object.values(saving.files).some(Boolean)) {
      showSnack("Finish saving changes before refreshing.");
      return;
    }
    if (isOmsStaff && !isAggregatorMember) {
      setProfileRefresh(v => v + 1);
      return;
    }
    const before = JSON.stringify(methods.getValues());
    const result = await reloadUser();
    if (!profileId || isOmsStaff || result.isError || result.data?.profileId !== profileId) return;
    const updated = await reloadProfile();
    if (updated.isSuccess && ownerId && JSON.stringify(methods.getValues()) === before) {
      hydrated.current = null;
      setManualRefresh(v => v + 1);
    }
  });
  const theme = useTheme();
  const dispatch = useDispatch();
  const s = useSelector((state: RootState) => state.profile);

  const [activeTab, setActiveTab] = useState("profile");
  const [isEditMode, setIsEditMode] = useState(false);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [isOmsStaff, setIsOmsStaff] = useState(false);
  const [isAggregatorMember, setIsAggregatorMember] = useState(false);

  // Snackbar
  const [snackVisible, setSnackVisible] = useState(false);
  const [snackMsg, setSnackMsg] = useState("");
  const showSnack = (msg: string) => {
    setSnackMsg(msg);
    setSnackVisible(true);
  };

  // ---------------- FETCH AUTH PROFILE ----------------
  const { data: user, refetch: reloadUser, isLoading: loadingUser } = useProfile(
    authLoaded && (!isOmsStaff || isAggregatorMember),
  );
  const profileId = user?.profileId;

  // ---------------- FETCH AGGREGATOR PROFILE ----------------
  const { data: aggProfile, refetch: reloadProfile, isLoading: loadingAgg } = useAggregatorDetails(
    !isOmsStaff ? (profileId ?? "") : "",
  );

  const updateUser = useUpdateUser();

  // ---------------- REACT-HOOK-FORM ----------------
  const methods = useForm<any>({
    resolver: yupResolver(MasterProfileSchema),
    defaultValues: {
      ...s,
      aadhaarNumber: (s as any)?.aadhaarNumber || "",
      avatar: null,
      documents: {
        aadhaarFront: s.documents?.aadhaarFront || null,
        aadhaarBack: s.documents?.aadhaarBack || null,
        panCard: s.documents?.panCard || null,
        gstCertificate: s.documents?.gstCertificate || null,
        incorporationCertificate: s.documents?.incorporationCertificate || null,
        bankStatement: s.documents?.bankStatement || null,
        cancelledCheque: s.documents?.cancelledCheque || null,
        addressProof: s.documents?.addressProof || null,
        // authorizedSignatory: s.documents?.authorizedSignatory || null,
      },
    },
    shouldUnregister: false,
    mode: "onChange",
    reValidateMode: "onChange",
  });

  const isAdmin = !isOmsStaff && !isAggregatorMember && user?.role?.toUpperCase() === "AGGREGATOR_ADMIN";
  const ownerId = isAdmin && user?._id && aggProfile?._id === profileId ? aggProfile?._id : undefined;
  const { kycRequest } = useLocalSearchParams<{ kycRequest?: string }>();
  const lastKycRequest = useRef<string | undefined>(undefined);
  const profileScroll = useRef<KeyboardAwareScrollView>(null);
  useEffect(() => {
    if (!ownerId || !kycRequest || lastKycRequest.current === kycRequest) return;
    lastKycRequest.current = kycRequest;
    setActiveTab("kyc");
    profileScroll.current?.scrollToPosition(0, 0, false);
  }, [ownerId, kycRequest]);

  const saving = useProfileSaving(methods, isAdmin ? user?._id : undefined, ownerId);
  const [profileRefresh, setProfileRefresh] = useState(0);
  const [manualRefresh, setManualRefresh] = useState(0);
  const hydrated = useRef<string | null>(null);
  const formContextValue = useMemo(() => ({
    isEditMode: !!ownerId || isEditMode, activeTab, flush: saving.flush,
  }), [isEditMode, activeTab, ownerId, saving.flush]);

  useEffect(() => {
    let mounted = true;

    const loadOmsProfile = async () => {
      const [storedAuthSource, storedToken, storedUser] =
        await Promise.all([
          AsyncStorage.getItem("authSource"),
          AsyncStorage.getItem("token"),
          AsyncStorage.getItem("user"),
        ]);

      const claims = decodeJwt(storedToken);
      const role = String(claims?.role || "").toLowerCase();
      const isStaff =
        storedAuthSource === "oms" &&
        role !== "aggregator_admin" &&
        role !== "aggregator_member";
      const isAggMember = role === "aggregator_member";

      if (!mounted) return;

      setIsOmsStaff(isStaff);
      setIsAggregatorMember(isAggMember);
      if (isStaff && !isAggMember) {
        let parsedUser = null;
        try {
          parsedUser = storedUser ? JSON.parse(storedUser) : null;
        } catch {
          parsedUser = null;
        }
        methods.reset({
          ...methods.getValues(),
          ...getOmsProfileValues(claims, parsedUser),
        });
        setActiveTab("profile");
        setIsEditMode(false);
      }
      setAuthLoaded(true);
    };

    loadOmsProfile();

    return () => {
      mounted = false;
    };
  }, [methods, profileRefresh]);

  // ---------------- MAP USER PROFILE TO FORM (For Aggregator Members) ----------------
  useEffect(() => {
    if (user?.role?.toUpperCase() === "AGGREGATOR_MEMBER") {
      setIsAggregatorMember(true);
    }
  }, [user?.role]);

  useEffect(() => {
    if (!isAggregatorMember || !user) return;

    const { firstName, lastName } = splitName(user.username);

    dispatch(updateField({ key: "username", value: user.username || "" }));
    dispatch(updateField({ key: "email", value: user.email || "" }));
    dispatch(updateField({ key: "phone", value: user.contact || "" }));
    dispatch(updateField({ key: "photoUrl", value: user.photoUrl || null }));
    dispatch(updateField({ key: "status", value: user.status || "ACTIVE" }));

    const avatarFromBackend = urlToFile(user.photoUrl);
    const currentAvatar = methods.getValues("avatar");
    const avatarToUse = currentAvatar?.uri ? currentAvatar : avatarFromBackend;

    methods.reset({
      ...methods.getValues(),
      email: user.email || "",
      phone: user.contact || "",
      status: user.status || "ACTIVE",
      firstName,
      lastName,
      avatar: avatarToUse,
    } as any);
  }, [user, isAggregatorMember, dispatch, methods]);

  // ---------------- MAP BACKEND DATA → FORM + REDUX ----------------
  useEffect(() => {
    if (isOmsStaff || isAggregatorMember || !aggProfile) return;
    // Mutations invalidate React Query caches. Never reset a draft while the
    // user is typing in another field or a file is still being uploaded.
    if (ownerId && hydrated.current === ownerId) {
      methods.setValue("kycStatus", aggProfile.kycStatus);
      methods.setValue("kycRejectionReason", aggProfile.kycRejectionReason);
      return;
    }
    hydrated.current = ownerId ?? null;

    const { firstName, lastName } = splitName(aggProfile.user?.username);
    const normalizedDocs = normalizeDocsFromBackend(aggProfile.documents);

    Object.entries(aggProfile).forEach(([key, value]) => {
      dispatch(updateField({ key: key as any, value }));
    });

    dispatch(
      updateField({ key: "email", value: aggProfile.user?.email || "" }),
    );
    dispatch(
      updateField({ key: "phone", value: aggProfile.user?.contact || "" }),
    );
    dispatch(
      updateField({
        key: "status",
        value: aggProfile.user?.status || "ACTIVE",
      }),
    );
    dispatch(updateField({ key: "firstName" as any, value: firstName }));
    dispatch(updateField({ key: "lastName" as any, value: lastName }));

    const avatarFromBackend = urlToFile(aggProfile.user?.photoUrl);

    const avatarToUse = avatarFromBackend;

    methods.reset({
      ...aggProfile,
      aadhaarNumber: (aggProfile as any).aadhaarNumber || "",
      documents: normalizedDocs,
      email: aggProfile.user?.email || "",
      phone: aggProfile.user?.contact || "",
      status: aggProfile.user?.status || "ACTIVE",
      firstName,
      lastName,
      avatar: avatarToUse,
    } as any);
  }, [aggProfile, dispatch, isOmsStaff, isAggregatorMember, methods, ownerId, manualRefresh]);

  const hasRegisteredBusiness = methods.watch("hasRegisteredBusiness");
  const isFreelance =
    hasRegisteredBusiness === false || aggProfile?.hasRegisteredBusiness === false;

  useEffect(() => {
    if (isFreelance && activeTab === "business") {
      setActiveTab("profile");
    }
  }, [isFreelance, activeTab]);

  // ---------------- LOADING STATES ----------------
  if (
    !authLoaded ||
    (!isOmsStaff && (loadingUser || loadingAgg)) ||
    (isAggregatorMember && loadingUser)
  ) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: theme.colors.background,
        }}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={{ marginTop: 10, color: theme.colors.onSurfaceVariant }}>
          Loading your profile...
        </Text>
      </View>
    );
  }

  if (!isOmsStaff && (!profileId || (isAdmin && !ownerId))) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: theme.colors.background,
        }}
      >
        <Text style={{ color: theme.colors.onSurface }}>
          No aggregator profile found.
        </Text>
      </View>
    );
  }

  // ---------------- SAVE HANDLER ----------------
  const onSave = async (values: any) => {
    try {
      const capitalizedFirstName = capitalizeName(values.firstName);
      const capitalizedLastName = capitalizeName(values.lastName);
      const username =
        `${capitalizedFirstName} ${capitalizedLastName}`.trim();

      const photoUrl = values.avatar?.uri || null;

      if (user?._id) {
        await updateUser.mutateAsync({
          id: user._id,
          username,
          contact: values.phone,
          photoUrl,
        });
      }

      setIsEditMode(false);
      showSnack("Profile updated successfully");
    } catch (e: any) {
      showSnack(e?.message || "Failed to update profile");
    }
  };

  const renderTab = () => {
    if (!isAdmin) {
      return <ProfileTab uiState={formContextValue} onSnack={showSnack} />;
    }

    switch (activeTab) {
      case "profile":
        return <ProfileTab uiState={formContextValue} saving={saving} onSnack={showSnack} />;
      case "business":
        if (isFreelance) return null;
        return <BusinessTab uiState={formContextValue} />;
      case "banking":
        return <BankingTab uiState={formContextValue} />;
      case "kyc":
        return <KYCTab saving={saving} />;
      default:
        return null;
    }
  };

  return (
    <FormProvider {...methods}>
      {isAdmin && <SaveIndicator saving={saving} />}
      <KeyboardAwareScrollView ref={profileScroll} refreshControl={pageRefresh}
        enableOnAndroid
        keyboardShouldPersistTaps="handled"
        extraScrollHeight={24}
        style={{ flex: 1, backgroundColor: theme.colors.background }}
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
      >
        <View
          style={{
            marginBottom: 30,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <View style={{ flexShrink: 1 }}>
            <Text
              variant="headlineLarge"
              style={{ fontWeight: "700", marginBottom: 4 }}
            >
              Settings
            </Text>
            <Text
              variant="bodyMedium"
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              {isAdmin ? "Tap a field to edit your details." : "Manage your account."}
            </Text>
          </View>

          {!isAdmin && (!isOmsStaff || isAggregatorMember) && (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity
                onPress={() => setIsEditMode((p) => !p)}
                style={{
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 16,
                  paddingVertical: 6,
                  borderRadius: 20,
                  backgroundColor: isEditMode
                    ? theme.colors.errorContainer
                    : theme.colors.primaryContainer,
                }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "500",
                    color: isEditMode
                      ? theme.colors.onErrorContainer
                      : theme.colors.onPrimaryContainer,
                  }}
                >
                  {isEditMode ? "Cancel" : "Edit"}
                </Text>
              </TouchableOpacity>

              {isEditMode && (
                <TouchableOpacity
                  onPress={() =>
                    methods.handleSubmit(onSave, () =>
                      showSnack(
                        "Please fill all the required details correctly.",
                      ),
                    )()
                  }
                  style={{
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 16,
                    paddingVertical: 6,
                    borderRadius: 20,
                    backgroundColor: theme.colors.primary,
                  }}
                >
                  <Text
                    style={{ fontSize: 14, fontWeight: "500", color: "white" }}
                  >
                    Save
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        {isAdmin && (
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-around",
              marginBottom: 10,
              paddingVertical: 4,
              borderBottomWidth: 1,
              borderBottomColor: theme.colors.outline,
            }}
          >
            {[
              {
                key: "profile",
                label: "Profile",
                icon: "person-circle-outline",
              },
              ...(!isFreelance
                ? [
                    {
                      key: "business",
                      label: "Business",
                      icon: "briefcase-outline",
                    },
                  ]
                : []),
              { key: "banking", label: "Banking", icon: "business-outline" },
              { key: "kyc", label: "KYC", icon: "shield-checkmark-outline" },
            ].map((tab) => (
              <TouchableOpacity
                key={tab.key}
                onPress={() => {
                  Keyboard.dismiss();
                  saving.flush();
                  setActiveTab(tab.key);
                }}
                style={{ alignItems: "center", flex: 1, paddingVertical: 6 }}
              >
                <Ionicons
                  name={tab.icon as any}
                  size={23}
                  color={
                    activeTab === tab.key
                      ? theme.colors.primary
                      : theme.colors.onSurfaceVariant
                  }
                />

                <Text
                  style={{
                    marginTop: 3,
                    fontSize: 13,
                    fontWeight: activeTab === tab.key ? "700" : "500",
                    color:
                      activeTab === tab.key
                        ? theme.colors.primary
                        : theme.colors.onSurface,
                  }}
                >
                  {tab.label}
                </Text>

                {activeTab === tab.key && (
                  <View
                    style={{
                      marginTop: 4,
                      height: 2,
                      width: "100%",
                      backgroundColor: theme.colors.primary,
                      borderRadius: 10,
                    }}
                  />
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View>{renderTab()}</View>
        <View style={{ height: 60 }} />
      </KeyboardAwareScrollView>

      <View
        style={{
          position: "absolute",
          top: 25,
          left: 0,
          right: 0,
          alignItems: "center",
          zIndex: 999,
        }}
      >
        <Snackbar
          visible={snackVisible}
          onDismiss={() => setSnackVisible(false)}
          duration={2200}
          style={{ backgroundColor: theme.colors.primary }}
        >
          {snackMsg}
        </Snackbar>
      </View>
    </FormProvider>
  );
}
