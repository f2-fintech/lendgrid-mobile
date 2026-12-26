import { Feather } from "@expo/vector-icons";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useTheme } from "react-native-paper";

type Props = { submitted: number; approved: number; disbursed: number; rejected: number };

export default function QuickStats({ submitted, approved, disbursed, rejected }: Props) {
  const { colors, dark } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const columns = width / fontScale < 356 ? 2 : 4;
  const items = [
    {
      label: "Submitted",
      value: submitted,
      icon: "file-text",
      color: dark ? "#B5B5FF" : "#554DD5",
    },
    { label: "Approved", value: approved, icon: "thumbs-up", color: dark ? "#94C7FF" : "#2563CF" },
    {
      label: "Disbursed",
      value: disbursed,
      icon: "check-circle",
      color: dark ? "#57DEBE" : "#06856C",
    },
    { label: "Rejected", value: rejected, icon: "x-circle", color: dark ? "#FDA4AF" : "#CE435A" },
  ] as const;
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.onSurface }]}>
        Application overview
      </Text>
      <View
        style={[
          styles.grid,
          { backgroundColor: colors.surface, borderColor: dark ? "#37394B" : "#E4E6F0" },
        ]}
      >
        {items.map(({ label, value, icon, color }, i) => (
          <View
            key={label}
            accessible
            style={[
              styles.metric,
              {
                width: columns === 2 ? "50%" : "25%",
                borderLeftWidth: i % columns ? 1 : 0,
                borderColor: dark ? "#38394D" : "#EBEBF5",
              },
            ]}
          >
            <Feather name={icon} size={18} color={color} />
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={[styles.count, { color: colors.onSurface }]}
            >
              {value}
            </Text>
            <Text style={[styles.caption, { color: colors.onSurfaceVariant }]}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { marginHorizontal: 20, marginBottom: 8 },
  title: { fontSize: 17, fontWeight: "700", marginBottom: 10, letterSpacing: -0.25 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 18,
    paddingVertical: 15,
    borderWidth: 1,
    borderRadius: 17,
  },
  metric: { alignItems: "center", paddingHorizontal: 3 },
  count: { fontSize: 21, fontWeight: "800", marginTop: 5, marginBottom: 2 },
  caption: { fontSize: 12, fontWeight: "500", textAlign: "center" },
});
