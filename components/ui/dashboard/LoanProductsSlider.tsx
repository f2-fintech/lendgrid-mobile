import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useTheme } from "react-native-paper";
import { LOAN_PRODUCTS } from "@/app/(tab)/loan-products";

export default function LoanProductsSlider() {
  const { colors, dark } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - 74, 336);
  const open = () => router.push("/(tab)/loan-products");
  const accent = dark ? "#BCB9FF" : "#4741C6";
  return (
    <View style={{ marginBottom: 22 }}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.onSurface }]}>
          Featured loans
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="View all loan products"
          onPress={open}
          style={styles.link}
        >
          <Text style={{ fontSize: 13, fontWeight: "700", color: accent }}>View all</Text>
          <Feather name="arrow-right" size={15} color={accent} />
        </TouchableOpacity>
      </View>
      <FlatList
        horizontal
        data={LOAN_PRODUCTS}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
        decelerationRate="fast"
        snapToInterval={cardWidth + 12}
        snapToAlignment="start"
        renderItem={({ item }) => (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={open}
            style={[
              styles.item,
              {
                width: cardWidth,
                backgroundColor: colors.surface,
                borderColor: dark ? "#37394B" : "#E4E6F0",
              },
            ]}
          >
            <Feather name={item.icon as keyof typeof Feather.glyphMap} size={21} color={accent} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={{ fontWeight: "700", fontSize: 14, color: colors.onSurface }}>
                {item.title}
              </Text>
              <View style={styles.row}>
                <Text style={{ fontSize: 12, color: colors.onSurfaceVariant }}>
                  {item.interestRate}
                </Text>
                <Text
                  style={{ fontSize: 12, fontWeight: "700", color: dark ? "#68E1BE" : "#04765B" }}
                >
                  {item.maxAmount}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    marginHorizontal: 20,
    marginBottom: 4,
  },
  title: { fontSize: 17, fontWeight: "700", letterSpacing: -0.25 },
  link: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 44 },
  list: { paddingHorizontal: 20, gap: 12 },
  item: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 13,
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
