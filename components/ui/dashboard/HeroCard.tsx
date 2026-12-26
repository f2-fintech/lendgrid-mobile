import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { useTheme } from "react-native-paper";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

type Props = {
  earned: number;
  paid: number;
  pending: number;
  count: number;
  totalCount: number;
  loading: boolean;
  failed: boolean;
};

export default function HeroCard({
  earned,
  paid,
  pending,
  count,
  totalCount,
  loading,
  failed,
}: Props) {
  const router = useRouter();
  const { dark } = useTheme();
  const { fontScale, width } = useWindowDimensions();
  const stack = width / fontScale < 300;
  const amount = (n: number) => (loading || failed ? "—" : currency.format(n));
  const caption = loading
    ? "Loading transactions…"
    : failed
      ? "Pull down to retry"
      : (count < totalCount ? count + " of " + totalCount : count) +
        (totalCount === 1 ? " transaction" : " transactions");
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      accessibilityRole="button"
      accessibilityHint="View commissions"
      onPress={() => router.push("/commissions")}
      style={styles.container}
    >
      <LinearGradient
        colors={dark ? ["#37308C", "#292568", "#202054"] : ["#3730A3", "#4338CA", "#6155E8"]}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={styles.card}
      >
        <View pointerEvents="none" style={styles.ring} />
        <View style={styles.top}>
          <View style={styles.label}>
            <Feather name="credit-card" size={16} color="#EFEFFF" />
            <Text style={styles.heading}>Commission</Text>
          </View>
          <View style={styles.link}>
            <Feather name="arrow-up-right" size={19} color="#FFF" />
          </View>
        </View>
        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.total}>
          {amount(earned)}
        </Text>
        <Text style={styles.caption}>{caption}</Text>
        <View style={[styles.split, stack && { flexDirection: "column", gap: 12 }]}>
          {[
            { label: "Paid", value: paid, color: "#62F1C6" },
            { label: "Pending", value: pending, color: "#FFD477" },
          ].map(({ label, value, color }, index) => (
            <View
              key={label}
              style={[!stack && styles.half, !stack && index === 1 && styles.divider]}
            >
              <View style={styles.label}>
                <View style={[styles.dot, { backgroundColor: color }]} />
                <Text style={styles.detail}>{label}</Text>
              </View>
              <Text numberOfLines={1} adjustsFontSizeToFit style={styles.value}>
                {amount(value)}
              </Text>
            </View>
          ))}
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}
const styles = StyleSheet.create({
  container: { marginHorizontal: 20, marginBottom: 18 },
  card: {
    paddingHorizontal: 19,
    paddingTop: 14,
    paddingBottom: 17,
    borderRadius: 21,
    overflow: "hidden",
  },
  ring: {
    position: "absolute",
    right: -104,
    top: -148,
    borderRadius: 165,
    width: 330,
    height: 330,
    borderWidth: 47,
    borderColor: "#FFFFFF0E",
    backgroundColor: "#FFFFFF09",
  },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { flexDirection: "row", alignItems: "center", gap: 7 },
  heading: { color: "#F2F2FF", fontWeight: "600", fontSize: 15 },
  link: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF23",
  },
  total: {
    fontSize: 32,
    letterSpacing: -0.7,
    fontWeight: "800",
    color: "white",
    marginVertical: 2,
  },
  caption: { color: "#E0E3FF", fontSize: 12 },
  split: {
    flexDirection: "row",
    marginTop: 14,
    paddingTop: 13,
    borderTopWidth: 1,
    borderColor: "#FFFFFF36",
  },
  half: { flex: 1, paddingRight: 8 },
  divider: { borderLeftWidth: 1, borderColor: "#FFFFFF36", paddingLeft: 18, paddingRight: 0 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  detail: { fontSize: 13, fontWeight: "500", color: "#ECEEFF" },
  value: { fontSize: 18, fontWeight: "700", color: "#FFFFFF", marginTop: 4 },
});
