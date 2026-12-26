import { View } from "react-native";
import { useTheme } from "react-native-paper";

export default function SkeletonLoader() {
  const { colors } = useTheme();
  const block = { backgroundColor: colors.surfaceVariant, borderRadius: 16, opacity: 0.65 };
  return (
    <View
      accessible
      accessibilityLabel="Loading dashboard"
      style={{ flex: 1, width: "100%", padding: 20, gap: 16 }}
    >
      <View style={[block, { width: "44%", height: 28 }]} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={[block, { height: 50, flex: 1.28 }]} />
        <View style={[block, { height: 50, flex: 1 }]} />
      </View>
      <View style={[block, { height: 196 }]} />
      {[0, 1].map((index) => (
        <View key={index} style={{ gap: 12 }}>
          <View style={[block, { height: 20, width: "50%" }]} />
          <View style={[block, { height: 102 }]} />
        </View>
      ))}
    </View>
  );
}
