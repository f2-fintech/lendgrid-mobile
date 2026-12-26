import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { useTheme } from "react-native-paper";
import type { AggregatorProfile } from "@/types/api-response";
import { kycProgress } from "@/components/ui/profile/kyc-progress";

function KycReminder({ profile }: { profile: AggregatorProfile }) {
  const { dark } = useTheme();
  const router = useRouter();
  const { count, keys } = kycProgress(profile.documents, profile.hasRegisteredBusiness === false);
  const rejected = profile.kycStatus === "REJECTED";
  if (!rejected && (profile.kycStatus !== "PENDING" || count === keys.length)) return null;
  const ink = dark ? "#FFD88C" : "#824600";
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={() =>
        router.push({
          pathname: "/(tab)/profile",
          params: { kycRequest: String(Date.now()) },
        })
      }
      style={[
        styles.reminder,
        {
          backgroundColor: dark ? "#35291E" : "#FFF7E7",
          borderColor: dark ? "#604729" : "#FFE1A8",
        },
      ]}
    >
      <Feather name="shield" size={21} color={ink} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontWeight: "700", fontSize: 14, color: ink }}>
          {rejected ? "Review your KYC" : "Complete your KYC"}
        </Text>
        <Text style={{ color: ink, fontSize: 12 }}>
          {rejected
            ? "Check the reason and update your details"
            : count + " of " + keys.length + " documents uploaded"}
        </Text>
      </View>
      <Feather name="chevron-right" size={19} color={ink} />
    </TouchableOpacity>
  );
}

export default function DashboardActions({ profile }: { profile?: AggregatorProfile }) {
  const { colors, dark } = useTheme();
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 345;
  const accent = dark ? "#B6B6FF" : "#4741C6";
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.onSurface }]}>
          Dashboard
        </Text>
        <Text style={{ color: colors.onSurfaceVariant, fontSize: 13, fontWeight: "500" }}>
          {new Date().toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </Text>
      </View>
      <View style={{ flexDirection: compact ? "column" : "row", gap: 10 }}>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => router.push("/create-application")}
          style={[styles.button, { backgroundColor: "#5046DB" }, !compact && { flex: 1.28 }]}
        >
          <Feather name="plus" color="white" size={19} />
          <Text style={[styles.actionText, { color: "white" }]}>Create Application</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() =>
            router.push({ pathname: "/(tab)/applications", params: { tab: "tickets" } })
          }
          style={[
            styles.button,
            {
              backgroundColor: dark ? "#222443" : "#F0F0FF",
              borderColor: dark ? "#47497A" : "#D7D6FC",
              borderWidth: 1,
            },
            !compact && { flex: 1 },
          ]}
        >
          <Feather name="search" color={accent} size={17} />
          <Text style={[styles.actionText, { color: accent }]}>Track Tickets</Text>
        </TouchableOpacity>
      </View>
      {profile && <KycReminder profile={profile} />}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginHorizontal: 20, gap: 12, marginBottom: 16 },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 6,
  },
  title: { fontSize: 25, fontWeight: "800", letterSpacing: -0.65 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 50,
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  actionText: { fontSize: 14, fontWeight: "700", flexShrink: 1, textAlign: "center" },
  reminder: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
});
