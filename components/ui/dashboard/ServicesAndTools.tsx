import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { useTheme } from "react-native-paper";
import { useAppConfig } from "@/contexts/ConfigContext";

export default function ServicesAndTools() {
  const { dark, colors } = useTheme();
  const { config } = useAppConfig();
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const tools = [
    {
      icon: "percent",
      label: "EMI calculator",
      route: "/emi-calculator",
      visible: config.showEmiCalculator,
      color: dark ? "#BDBAFF" : "#5046CF",
    },
    {
      icon: "users",
      label: config.isReviewMode ? config.terminology.bankerWord + " lists" : "Banker\nlists",
      route: "/banker-list",
      visible: true,
      color: dark ? "#6ED8CB" : "#087B72",
    },
    {
      icon: "credit-card",
      label: "Loan products",
      route: "/loan-products",
      visible: !config.isReviewMode,
      color: dark ? "#95C6FE" : "#2563BE",
    },
    {
      icon: "help-circle",
      label: "Help & support",
      route: "/help-support",
      visible: true,
      color: dark ? "#F8ABCD" : "#BD3E7F",
    },
  ] as const;
  const visible = tools.filter((tool) => tool.visible);
  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.onSurface }]}>
          Quick tools
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => router.push("/more")}
          style={styles.link}
        >
          <Text style={{ color: dark ? "#B7B4FF" : "#4741C6", fontWeight: "700", fontSize: 13 }}>
            All tools
          </Text>
          <Feather name="arrow-right" color={dark ? "#B7B4FF" : "#4741C6"} size={15} />
        </TouchableOpacity>
      </View>
      <View style={styles.row}>
        {visible.map(({ icon, label, route, color }) => (
          <TouchableOpacity
            accessibilityRole="button"
            key={route}
            onPress={() => router.push(route)}
            style={[
              styles.tool,
              {
                width:
                  width / fontScale < 340
                    ? "50%"
                    : visible.length === 4
                      ? "25%"
                      : visible.length === 3
                        ? "33.33%"
                        : "50%",
              },
            ]}
          >
            <View style={[styles.icon, { backgroundColor: color + (dark ? "24" : "12") }]}>
              <Feather name={icon} size={21} color={color} />
            </View>
            <Text style={[styles.label, { color: colors.onSurface }]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { marginHorizontal: 20, marginBottom: 14 },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    marginBottom: 3,
  },
  title: { fontSize: 17, fontWeight: "700", letterSpacing: -0.25 },
  link: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 44 },
  row: { flexDirection: "row", flexWrap: "wrap", rowGap: 14 },
  tool: { alignItems: "center", paddingHorizontal: 4, gap: 7 },
  icon: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  label: { textAlign: "center", fontSize: 12, fontWeight: "600", lineHeight: 16, maxWidth: 75 },
});
