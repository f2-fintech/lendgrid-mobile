import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import dayjs from "dayjs";
import { useTicketHistory } from "@/hooks/use-ticket-history_rest";
import type { CaseRow } from "./tracking";
import { usePalette } from "./FilterSheet";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
function History({ ticket }: { ticket: number }) {
  const p = usePalette();
  const history = useTicketHistory(ticket);
  return (
    <View style={{ paddingTop: 14, borderTopWidth: 1, borderColor: p.line }}>
      {history.isLoading ? (
        <ActivityIndicator color={p.accent} />
      ) : history.isError ? (
        <Pressable accessibilityRole="button" onPress={() => history.refetch()}>
          <Text style={{ color: p.red }}>Could not load history. Tap to retry.</Text>
        </Pressable>
      ) : !history.data?.length ? (
        <Text style={{ color: p.muted }}>No updates yet.</Text>
      ) : (
        history.data.map((h, i) => (
          <View key={h.id || i} style={[s.row, { alignItems: "flex-start", marginBottom: 12 }]}>
            <Feather name="clock" color={p.accent} size={15} />
            <View style={{ gap: 4, flex: 1 }}>
              <Text style={{ fontSize: 13, lineHeight: 19, color: p.text }}>
                {h.action?.replace(/<[^>]+>/g, "").trim() || "Updated"}
              </Text>
              <Text style={{ color: p.muted, fontSize: 12 }}>
                {h.created_at && dayjs(h.created_at).format("D MMM YYYY, h:mm A")}
              </Text>
            </View>
          </View>
        ))
      )}
    </View>
  );
}
export function CaseCard({
  row,
  open,
  edit,
  canEdit = true,
  showAppliedBy = false,
}: {
  row: CaseRow;
  open: boolean;
  edit: () => void;
  canEdit?: boolean;
  showAppliedBy?: boolean;
}) {
  const p = usePalette();
  const [history, show] = useState(open);
  const color = !row.ticketId
    ? p.accent
    : /reject|declin|cancel|closed|abnd/i.test(row.status)
      ? p.red
      : /disburs|approved|sanction/i.test(row.status)
        ? p.green
        : p.amber;
  return (
    <View style={[s.card, { backgroundColor: p.surface, borderColor: p.line }]}>
      <View style={[s.row, { justifyContent: "space-between", flexWrap: "wrap" }]}>
        <Text style={{ fontSize: 13, color: p.accent, fontWeight: "700" }}>
          {row.ticketId ? "F2FIN-" + row.ticketId : "Application #" + row.number}
        </Text>
        <View style={[s.badge, { backgroundColor: color + "16" }]}>
          <View style={{ height: 6, width: 6, borderRadius: 3, backgroundColor: color }} />
          <Text style={{ fontSize: 12, fontWeight: "700", color, flexShrink: 1 }}>{row.status}</Text>
        </View>
      </View>
      {showAppliedBy && !!row.appliedByName && (
        <Text style={[s.detail, { color: p.muted }]}>
          Applied by: {row.appliedByName}
        </Text>
      )}
      <View
        style={[
          s.row,
          { marginTop: 12, justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap" },
        ]}
      >
        <Text style={{ fontSize: 16, fontWeight: "700", color: p.text, flexShrink: 1 }}>{row.name}</Text>
        <Text style={{ fontSize: 16, fontWeight: "800", color: p.text }}>
          {Number.isFinite(row.amount) ? currency.format(row.amount) : "—"}
        </Text>
      </View>
      <Text style={[s.detail, { color: p.muted }]}>
        {[row.loan, row.lender].filter(Boolean).join("  ·  ") || "—"}
      </Text>
      {row.ticketId && row.number ? (
        <Text style={[s.detail, { color: p.muted }]}>
          {row.officialNumber ? "Application #" : "Application ID "}
          {row.number}
          {row.secondary ? "  ·  Loan: " + row.secondary : ""}
        </Text>
      ) : null}
      {showAppliedBy && !!row.appliedByName && (
        <Text style={[s.detail, { color: p.muted }]}>
          Applied by: {row.appliedByName}
        </Text>
      )}
      <View
        style={[
          s.row,
          {
            borderTopWidth: 1,
            borderColor: p.line,
            marginTop: 13,
            flexWrap: "wrap",
            columnGap: 14,
            rowGap: 0,
          },
        ]}
      >
        <View style={[s.row, { marginRight: "auto", minHeight: 44, gap: 5 }]}>
          <Feather name="calendar" size={13} color={p.muted} />
          <Text style={{ color: p.muted, fontSize: 12 }}>
            {row.timestamp ? dayjs(row.timestamp).format("DD MMM YYYY") : "—"}
          </Text>
        </View>
        {canEdit && row.customerId && row.appId ? (
          <Pressable accessibilityRole="button" onPress={edit} style={s.action}>
            <Feather name="file-text" size={14} color={p.accent} />
            <Text style={[s.link, { color: p.accent }]}>Edit docs</Text>
          </Pressable>
        ) : !canEdit ? (
          <View style={s.action}>
            <Feather name="eye" size={13} color={p.muted} />
            <Text style={{ fontSize: 12, fontWeight: "600", color: p.muted }}>View only</Text>
          </View>
        ) : null}
        {row.ticketId ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: history }}
            onPress={() => show(!history)}
            style={s.action}
          >
            <Text style={[s.link, { color: p.accent }]}>History</Text>
            <Feather name={history ? "chevron-up" : "chevron-down"} size={15} color={p.accent} />
          </Pressable>
        ) : null}
      </View>
      {history && row.ticketId ? <History ticket={row.ticketId} /> : null}
    </View>
  );
}
const s = StyleSheet.create({
  card: {
    paddingHorizontal: 16,
    paddingTop: 15,
    paddingBottom: 2,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 12,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  detail: { marginTop: 5, fontSize: 13, lineHeight: 18 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    maxWidth: "100%",
  },
  action: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 44 },
  link: { fontSize: 13, fontWeight: "700" },
});
