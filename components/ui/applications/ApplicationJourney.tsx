import React from "react";
import { Feather } from "@expo/vector-icons";
import { Modal, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Step0Values } from "./steps/Step_0_LoanDetails";
import type { Step1Values } from "./steps/Step_1_BasicDetails";
import type { Step4Values } from "./steps/Step_4_AdditionalDetails";

export function Journey({
  titles,
  index,
  max,
  skipped,
  go,
  save,
  clear,
}: {
  titles: string[];
  index: number;
  max: number;
  skipped: Record<number, boolean>;
  go: (step: number) => void;
  save?: () => void;
  clear?: () => void;
}) {
  const { colors: c } = useTheme();
  return (
    <View style={{ backgroundColor: c.surface, paddingHorizontal: 18, paddingTop: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 11, fontWeight: "800", color: c.primary, letterSpacing: 1 }}>
            STEP {index + 1} OF {titles.length}
          </Text>
          <Text
            accessibilityRole="header"
            style={{ fontSize: 21, fontWeight: "800", color: c.onSurface }}
          >
            {titles[index]}
          </Text>
        </View>
        {clear && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Clear form"
            onPress={clear}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: c.outlineVariant,
            }}
          >
            <Feather name="rotate-ccw" size={13} color={c.onSurfaceVariant} />
            <Text style={{ color: c.onSurfaceVariant, fontWeight: "700", fontSize: 12 }}>Clear</Text>
          </TouchableOpacity>
        )}
        {save && (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={save}
            style={{ paddingVertical: 12 }}
          >
            <Text style={{ color: c.primary, fontWeight: "700" }}>Save & exit</Text>
          </TouchableOpacity>
        )}
      </View>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {titles.map((t, i) => {
          const later = skipped[i] && i !== index;
          const color = later ? "#d97706" : i <= index ? c.primary : c.outlineVariant;
          return (
            <TouchableOpacity
              key={t}
              accessibilityRole="button"
              accessibilityLabel={t}
              accessibilityState={{ selected: i === index, disabled: i > max }}
              disabled={i > max}
              onPress={() => go(i)}
              style={{ flex: 1, minHeight: 46, justifyContent: "center" }}
            >
              <View style={{ height: 5, backgroundColor: color, borderRadius: 4 }} />
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: i === index ? "800" : "500",
                  color: i === index ? c.primary : c.onSurfaceVariant,
                  textAlign: "center",
                  marginTop: 4,
                }}
              >
                {later ? "Later" : ["Details", "Customer", "Income", "ID proof", "Finances"][i]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const money = (v: string) => "₹" + Number(v.replace(/,/g, "")).toLocaleString("en-IN");
export function Review({
  loan,
  person,
  extra,
  documents,
  edit,
  close,
  confirm,
}: {
  loan: Step0Values;
  person: Step1Values;
  extra: Step4Values;
  documents: string[];
  edit: (n: number) => void;
  close: () => void;
  confirm: () => void;
}) {
  const { colors: c } = useTheme();
  const insets = useSafeAreaInsets();
  const providers = loan.providerAmounts.length
    ? loan.providerAmounts
    : loan.selectedProviders
        .filter((p) => p && p !== "Others")
        .map((provider) => ({ provider, amount: loan.loanAmount }));
  const rows = [
    [
      loan.loanType + " · " + loan.tenure,
      ...providers.map((p) => p.provider + "   " + money(p.amount || loan.loanAmount)),
    ],
    [
      person.title + " " + person.name,
      "Mobile ending " + person.contact.slice(-4) + " · " + person.city + ", " + person.state,
    ],
    [documents[0]],
    [documents[1]],
    [
      "Annual income / turnover   " + money(extra.salary),
      "Existing EMI   " + (extra.existingEmi ? money(extra.existingEmi) : "—"),
      "Card liability   " + (extra.existingLiability ? money(extra.existingLiability) : "—"),
    ],
  ];
  return (
    <Modal animationType="slide" onRequestClose={close}>
      <View
        style={{
          flex: 1,
          paddingTop: insets.top + 14,
          paddingBottom: insets.bottom + 14,
          paddingHorizontal: 18,
          backgroundColor: c.background,
        }}
      >
        <Text style={{ fontSize: 24, fontWeight: "800", color: c.onSurface }}>
          Review application
        </Text>
        <Text style={{ color: c.onSurfaceVariant, marginVertical: 10 }}>
          Check the details below. Each provider receives a separate application.
        </Text>
        <ScrollView style={{ flex: 1 }}>
          {rows.map((lines, i) => (
            <View
              key={i}
              style={{
                borderRadius: 16,
                borderWidth: 1,
                borderColor: c.outlineVariant,
                padding: 15,
                marginBottom: 10,
                backgroundColor: c.surface,
              }}
            >
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => edit(i)}
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  paddingVertical: 7,
                }}
              >
                <Text style={{ color: c.onSurface, fontWeight: "800" }}>
                  {
                    [
                      "Provider amounts",
                      "Customer",
                      "Supporting files",
                      "Identity documents",
                      "Financial details",
                    ][i]
                  }
                </Text>
                <Text style={{ color: c.primary, fontWeight: "700" }}>Edit</Text>
              </TouchableOpacity>
              {lines.map((line, k) => (
                <Text key={k} style={{ color: c.onSurfaceVariant, lineHeight: 22 }}>
                  {line}
                </Text>
              ))}
            </View>
          ))}
        </ScrollView>
        <View style={{ flexDirection: "row", alignItems: "center", paddingTop: 10 }}>
          <TouchableOpacity onPress={close} style={{ padding: 16 }}>
            <Text style={{ color: c.primary, fontWeight: "700" }}>Back</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={confirm}
            style={{ flex: 1, padding: 16, backgroundColor: c.primary, borderRadius: 14 }}
          >
            <Text style={{ textAlign: "center", color: c.onPrimary, fontWeight: "800" }}>
              Submit {providers.length} application{providers.length === 1 ? "" : "s"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
