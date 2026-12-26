import { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "react-native-paper";
import dayjs from "dayjs";
import { type CaseRow, defaults, type Filters, month, lenders } from "./tracking";

export function usePalette() {
  const { dark, colors } = useTheme();
  return {
    dark,
    text: colors.onSurface,
    muted: dark ? "#B7BDCD" : "#58617A",
    surface: colors.surface,
    canvas: dark ? "#111218" : "#F5F6FB",
    line: dark ? "#363845" : "#E1E4EF",
    accent: dark ? "#B9B6FF" : "#4840C3",
    tint: dark ? "#29294D" : "#EEEDFF",
    solid: "#5046DB",
    green: dark ? "#61DBB6" : "#007856",
    red: dark ? "#FF9B9B" : "#B82643",
    amber: dark ? "#FFD281" : "#905100",
  };
}
type Props = { rows: CaseRow[]; value: Filters; close: () => void; apply: (next: Filters) => void };
export function FilterSheet({ rows, value, close, apply }: Props) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [draft, set] = useState(value);
  const [picker, pick] = useState<"from" | "to" | null>(null);
  const today = dayjs().format("YYYY-MM-DD");
  const presets = [
    { label: "This month", ...month() },
    { label: "Last month", ...month(-1) },
    { label: "All time", from: "", to: "" },
  ];
  const invalid = !!draft.from && draft.to < draft.from;
  const title = (label: string) => <Text style={[s.title, { color: p.text }]}>{label}</Text>;
  const chip = (label: string, active: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[
        s.chip,
        { backgroundColor: active ? p.tint : p.surface, borderColor: active ? p.accent : p.line },
      ]}
    >
      <Text style={{ fontSize: 13, fontWeight: "600", color: active ? p.accent : p.muted }}>
        {label}
      </Text>
    </Pressable>
  );
  const choices = (field: "loan" | "status" | "lender", label: string) => {
    const options = Array.from(
      new Set(
        [
          draft[field],
          ...rows.flatMap((r) => (field === "lender" ? lenders(r.lender) : [r[field]])),
        ].filter(Boolean),
      ),
    ).sort();
    if (!options.length) return null;
    return (
      <View>
        {title(label)}
        <View style={s.wrap}>
          {["", ...options].map((v) =>
            chip(v || "All", v === draft[field], () => set({ ...draft, [field]: v })),
          )}
        </View>
      </View>
    );
  };
  return (
    <Modal transparent visible animationType="slide" onRequestClose={close} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityLabel="Close filters"
          style={[StyleSheet.absoluteFill, { backgroundColor: "#0C122588" }]}
          onPress={close}
        />
        <View
          style={[s.sheet, { backgroundColor: p.surface, paddingBottom: Math.max(insets.bottom, 14) }]}
        >
          <View style={[s.bar, { borderBottomWidth: 1, borderColor: p.line }]}>
            <Text style={{ color: p.text, fontSize: 20, fontWeight: "800" }}>Filters</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={12}
              onPress={close}
            >
              <Feather name="x" size={22} color={p.text} />
            </Pressable>
          </View>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }}
          >
            {title("Date range")}
            <View style={s.wrap}>
              {presets.map(({ label, from, to }) =>
                chip(label, from === draft.from && to === draft.to, () => {
                  pick(null);
                  set({ ...draft, from, to });
                }),
              )}
            </View>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
              {(["from", "to"] as const).map((k) => (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  style={[s.date, { borderColor: picker === k ? p.accent : p.line }]}
                  onPress={() => pick(k)}
                >
                  <Text style={{ color: p.muted, fontSize: 12 }}>{k === "from" ? "From" : "To"}</Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 4,
                    }}
                  >
                    <Text style={{ color: p.text, fontWeight: "600", flexShrink: 1 }}>
                      {draft[k] ? dayjs(draft[k]).format("DD MMM YYYY") : "Any date"}
                    </Text>
                    <Feather name="calendar" size={15} color={p.accent} />
                  </View>
                </Pressable>
              ))}
            </View>
            {picker && (
              <DateTimePicker
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                themeVariant={p.dark ? "dark" : "light"}
                value={dayjs(draft[picker] && draft[picker] < today ? draft[picker] : today).toDate()}
                maximumDate={new Date()}
                onChange={(e, date) => {
                  if (Platform.OS !== "ios") pick(null);
                  if (!date || e.type === "dismissed") return;
                  const d = dayjs(date).format("YYYY-MM-DD");
                  set({ ...draft, from: draft.from || d, to: draft.to || today, [picker]: d });
                }}
              />
            )}
            {picker && Platform.OS === "ios" && chip("Done", true, () => pick(null))}
            {invalid && (
              <Text style={{ color: p.red, marginTop: 8 }}>
                End date must be on or after the start date.
              </Text>
            )}
            <Text style={{ color: p.muted, fontSize: 12, lineHeight: 17, marginTop: 10 }}>
              Unpicked cases use the submission date. Picked cases use the ticket creation date.
            </Text>
            {choices("status", "Status")}
            {choices("loan", "Loan type")}
            {choices("lender", "Lender")}
          </ScrollView>
          <View style={[s.bar, { borderTopWidth: 1, borderColor: p.line, gap: 18 }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                set(defaults());
                pick(null);
              }}
              style={{ padding: 10 }}
            >
              <Text style={{ fontWeight: "700", color: p.accent }}>Reset</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={invalid}
              onPress={() => apply(draft)}
              style={{
                flex: 1,
                backgroundColor: p.solid,
                borderRadius: 13,
                alignItems: "center",
                padding: 15,
                opacity: invalid ? 0.45 : 1,
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: "700", color: "white" }}>Apply filters</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
const s = StyleSheet.create({
  sheet: { maxHeight: "90%", borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden" },
  bar: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontSize: 15, fontWeight: "700", marginTop: 20, marginBottom: 10 },
  chip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 20,
    maxWidth: "100%",
  },
  date: { flex: 1, borderRadius: 12, borderWidth: 1, padding: 11, gap: 5 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
