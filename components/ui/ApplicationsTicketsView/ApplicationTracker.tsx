import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { OmsSubordinateItem } from "@/apis/modules/applications.api_rest";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { usePageRefresh } from "@/hooks/usePageRefresh";
import MultiStepApplicationForm from "../applications/MultiStepApplicationForm";
import { defaults, filterCases, periodLabel, type CaseRow, type Pickup } from "./tracking";
import { useTracking } from "./useTracking";
import { FilterSheet, usePalette } from "./FilterSheet";
import { CaseCard } from "./CaseCard";

type Props = {
  companyId?: string;
  userId?: string;
  ticketId?: string;
  openTicket: boolean;
  pickedOnly: boolean;
  hasTeamAccess?: boolean;
  teamMembers?: OmsSubordinateItem[];
  designation?: string;
};
export default function ApplicationTracker({
  companyId,
  userId,
  ticketId,
  openTicket,
  pickedOnly,
  hasTeamAccess = false,
  teamMembers = [],
  designation,
}: Props) {
  const router = useRouter();
  const p = usePalette();
  const list = useRef<FlatList<CaseRow>>(null);
  const [filters, filter] = useState(defaults);
  const [sheet, setSheet] = useState(false);
  const [pickup, select] = useState<Pickup>(pickedOnly ? "Picked" : "All");
  const [target, setTarget] = useState(ticketId);
  const [query, search] = useState(ticketId ? "F2FIN-" + ticketId : "");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [editing, edit] = useState<CaseRow | null>(null);
  const [selectedTeamMember, setSelectedTeamMember] = useState<string>("all");
  const isTeamAll = hasTeamAccess && selectedTeamMember === "all";
  const selectedSubId =
    hasTeamAccess &&
    selectedTeamMember !== "all" &&
    selectedTeamMember !== String(userId)
      ? selectedTeamMember
      : undefined;
  const useTeamScopeParam = hasTeamAccess && (isTeamAll || !!selectedSubId);
  const data = useTracking(companyId || "", userId, filters, target, {
    teamScope: useTeamScopeParam ? true : undefined,
    memberId: selectedSubId,
    designation: useTeamScopeParam ? designation : undefined,
  });
  const refresh = usePageRefresh(() => data.refetch());
  const { rows, counts } = useMemo(
    () => filterCases(data.data || [], filters, query, pickup),
    [data.data, filters, query, pickup],
  );
  const pages = Math.max(1, Math.ceil(rows.length / limit));
  const current = Math.min(page, pages);
  const start = (current - 1) * limit;
  const active = (["status", "loan", "lender"] as const).filter((key) => filters[key]);
  const period = target ? "All time" : periodLabel(filters);
  function jump(n = 1) {
    setPage(n);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }
  function reset() {
    filter(defaults());
    select("All");
    search("");
    setTarget(undefined);
    jump();
  }
  function openFilters() {
    Keyboard.dismiss();
    setSheet(true);
  }
  const muted = { color: p.muted };
  const button = { color: p.accent, fontWeight: "700" as const, fontSize: 13 };
  const showHistory = !query && !active.length && !!filters.from && !data.isError;
  const empty = !companyId
    ? "Company unavailable"
    : data.isError
      ? "Could not load applications"
      : "No matching applications";
  const nav = (next: boolean) => {
    const disabled = next ? current === pages : current === 1;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={next ? "Next page" : "Previous page"}
        style={[s.nav, { backgroundColor: p.surface, opacity: disabled ? 0.4 : 1 }]}
        disabled={disabled}
        onPress={() => jump(current + (next ? 1 : -1))}
      >
        <Feather name={next ? "chevron-right" : "chevron-left"} color={p.accent} size={20} />
      </Pressable>
    );
  };
  const header = (
    <View style={{ gap: 13, marginBottom: 12 }}>
      <View style={s.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Select date range"
          style={[s.row, { minHeight: 44, flexShrink: 1 }]}
          onPress={openFilters}
        >
          <Feather name="calendar" size={17} color={p.accent} />
          <Text style={{ fontWeight: "700", fontSize: 16, color: p.text, flexShrink: 1 }}>{period}</Text>
          <Feather name="chevron-down" color={p.accent} size={16} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create application"
          onPress={() => router.push("/create-application")}
          style={[s.create, { backgroundColor: p.solid }]}
        >
          <Feather name="plus" size={18} color="white" />
          <Text style={{ fontSize: 14, fontWeight: "700", color: "white" }}>Create</Text>
        </Pressable>
      </View>
      <View style={s.row}>
        <View style={[s.search, { backgroundColor: p.surface, borderColor: p.line }]}>
          <Feather name="search" color={p.muted} size={17} />
          <TextInput
            style={{ flex: 1, fontSize: 14, color: p.text, paddingVertical: 10 }}
            placeholderTextColor={p.muted}
            placeholder="Name, phone, application or ticket ID"
            accessibilityLabel="Search applications and tickets"
            value={query}
            onChangeText={(v) => {
              setTarget(undefined);
              search(v);
              setPage(1);
            }}
            autoCorrect={false}
            returnKeyType="search"
          />
          {!!query && (
            <Pressable
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => {
                setTarget(undefined);
                search("");
                setPage(1);
              }}
            >
              <Feather name="x" size={18} color={p.muted} />
            </Pressable>
          )}
        </View>
        <Pressable
          accessibilityLabel="Filters"
          accessibilityRole="button"
          style={[
            s.filter,
            {
              backgroundColor: active.length ? p.solid : p.tint,
              borderColor: active.length ? p.solid : p.line,
            },
          ]}
          onPress={openFilters}
        >
          <Feather name="sliders" size={19} color={active.length ? "white" : p.accent} />
        </Pressable>
      </View>
      {active.length > 0 && (
        <View style={[s.row, { flexWrap: "wrap" }]}>
          {active.map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={"Remove " + filters[key]}
              style={[s.pill, { backgroundColor: p.tint }]}
              onPress={() => {
                filter({ ...filters, [key]: "" });
                setPage(1);
              }}
            >
              <Text style={[button, { flexShrink: 1 }]}>{filters[key]}</Text>
              <Feather name="x" color={p.accent} size={14} />
            </Pressable>
          ))}
        </View>
      )}
      <View style={[s.row, { gap: 6, flexWrap: "wrap" }]}>
        {(["All", "Submitted", "Picked"] as const).map((label) => {
          const selected = pickup === label;
          return (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                select(label);
                setPage(1);
              }}
              style={[
                s.pill,
                {
                  minHeight: 40,
                  backgroundColor: selected ? p.solid : p.surface,
                  borderColor: selected ? p.solid : p.line,
                },
              ]}
            >
              <Text style={{ fontSize: 13, fontWeight: "600", color: selected ? "white" : p.muted }}>
                {label}
              </Text>
              <Text style={{ fontSize: 13, fontWeight: "800", color: selected ? "white" : p.text }}>
                {data.data ? counts[label] : "–"}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {hasTeamAccess && teamMembers.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, paddingRight: 8 }}
        >
          {[
            { key: "all", label: "All Team" },
            ...(userId ? [{ key: String(userId), label: "My Only" }] : []),
            ...teamMembers
              .filter((m) => !userId || String(m.id) !== String(userId))
              .map((m) => ({ key: String(m.id), label: m.username })),
          ].map((opt) => {
            const selected = selectedTeamMember === opt.key;
            return (
              <Pressable
                key={opt.key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  setSelectedTeamMember(opt.key);
                  jump(1);
                }}
                style={[
                  s.pill,
                  {
                    minHeight: 36,
                    backgroundColor: selected ? p.solid : p.surface,
                    borderColor: selected ? p.solid : p.line,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "600",
                    color: selected ? "white" : p.muted,
                  }}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      <View style={s.row}>
        <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: "700", color: p.text }}>
          {data.data
            ? rows.length + " " + (rows.length === 1 ? "application" : "applications")
            : "Applications"}
        </Text>
        {data.isFetching && data.data ? <ActivityIndicator color={p.accent} /> : null}
        {query ||
        active.length ||
        pickup !== "All" ||
        filters.from !== defaults().from ||
        filters.to !== defaults().to ? (
          <Pressable
            hitSlop={9}
            accessibilityRole="button"
            style={{ marginLeft: "auto" }}
            onPress={reset}
          >
            <Text style={button}>Clear all</Text>
          </Pressable>
        ) : (
          <Text style={[muted, { fontSize: 12, marginLeft: "auto" }]}>Newest first</Text>
        )}
      </View>
      {data.isError && !!data.data && (
        <Pressable onPress={() => data.refetch()}>
          <Text style={{ color: p.red }}>Showing previous results. Tap to retry.</Text>
        </Pressable>
      )}
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: p.canvas }}>
      <FlatList
        ref={list}
        data={rows.slice(start, start + limit)}
        keyExtractor={(row) => row.key}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        refreshControl={companyId ? refresh : undefined}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 125,
        }}
        ListHeaderComponent={header}
        renderItem={({ item }) => {
          const isOwn =
            !hasTeamAccess ||
            !userId ||
            item.appliedBy == null ||
            String(item.appliedBy) === String(userId);
          return (
            <CaseCard
              row={item}
              open={!!target && openTicket}
              edit={() => edit(item)}
              canEdit={isOwn}
              showAppliedBy={hasTeamAccess}
            />
          );
        }}
        ListEmptyComponent={
          <View style={{ alignItems: "center", gap: 12, paddingVertical: 56 }}>
            {data.isLoading ? (
              <ActivityIndicator color={p.accent} size="large" />
            ) : (
              <>
                <Feather name={data.isError ? "alert-circle" : "inbox"} size={32} color={p.muted} />
                <Text style={{ fontWeight: "700", fontSize: 16, color: p.text }}>{empty}</Text>
                {!!companyId && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={
                      data.isError
                        ? () => data.refetch()
                        : showHistory
                          ? () => {
                              filter({ ...filters, from: "", to: "" });
                              jump();
                            }
                          : reset
                    }
                    style={[s.pill, { backgroundColor: p.tint }]}
                  >
                    <Text style={button}>
                      {data.isError ? "Try again" : showHistory ? "Show all dates" : "Reset filters"}
                    </Text>
                  </Pressable>
                )}
              </>
            )}
          </View>
        }
        ListFooterComponent={
          rows.length ? (
            <View style={[s.row, { justifyContent: "space-between", flexWrap: "wrap" }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change rows per page"
                style={[s.row, { minHeight: 44 }]}
                onPress={() => {
                  setLimit(limit === 10 ? 25 : limit === 25 ? 50 : 10);
                  jump();
                }}
              >
                <Text style={button}>{limit} per page</Text>
                <Feather name="repeat" size={14} color={p.accent} />
              </Pressable>
              <View style={s.row}>
                {nav(false)}
                <Text style={muted}>
                  {current} / {pages}
                </Text>
                {nav(true)}
              </View>
            </View>
          ) : null
        }
      />
      {sheet && (
        <FilterSheet
          rows={data.data || []}
          value={target ? { ...filters, from: "", to: "" } : filters}
          close={() => setSheet(false)}
          apply={(next) => {
            if (next.status !== filters.status) select("All");
            filter(next);
            setTarget(undefined);
            setSheet(false);
            jump();
          }}
        />
      )}
      {!!editing && (
        <Modal
          visible
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => edit(null)}
        >
          <MultiStepApplicationForm
            editMode
            initialCustomerId={String(editing.customerId)}
            initialApplicationId={editing.appId}
            onClose={() => {
              edit(null);
              data.refetch();
            }}
          />
        </Modal>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 9 },
  create: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    minHeight: 44,
    paddingHorizontal: 16,
    gap: 6,
    marginLeft: "auto",
  },
  search: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  filter: {
    height: 48,
    width: 48,
    borderWidth: 1,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "transparent",
    paddingHorizontal: 13,
    paddingVertical: 8,
    maxWidth: "100%",
  },
  nav: { height: 44, width: 44, alignItems: "center", justifyContent: "center", borderRadius: 14 },
});
