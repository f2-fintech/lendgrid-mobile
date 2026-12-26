import { Controller, useFormContext } from "react-hook-form";
import { View } from "react-native";
import { ProgressBar, Text, TextInput, useTheme } from "react-native-paper";
import FileUploadField from "./FileUploadField";
import { kycProgress } from "./kyc-progress";
import type { ProfileSaving } from "./useProfileSaving";

const labels = {
  aadhaarFront: "Aadhaar front",
  aadhaarBack: "Aadhaar back",
  panCard: "PAN card",
  addressProof: "Address proof",
  gstCertificate: "GST certificate",
} as const;
type Doc = keyof typeof labels;

export default function KYCTab({ saving }: { saving: ProfileSaving }) {
  const { colors } = useTheme();
  const { watch, control } = useFormContext();
  const docs = watch("documents");
  const status = String(watch("kycStatus") || "PENDING");
  const rejection = watch("kycRejectionReason");
  const freelance = watch("hasRegisteredBusiness") === false;
  const { additional, keys, count } = kycProgress(docs, freelance);
  const file = (field: Doc) => (
    <FileUploadField key={field} label={labels[field]} field={field} uri={docs?.[field]?.uri} saving={saving} />
  );
  const title = (value: string) => (
    <Text variant="titleMedium" style={{ fontWeight: "700", marginTop: 20, marginBottom: 6 }}>{value}</Text>
  );
  const number = (name: "aadhaarNumber" | "panNumber") => (
    <Controller name={name} control={control} render={({ field, fieldState }) => (
      <View style={{ marginBottom: 8 }}>
        <TextInput mode="outlined" label={name === "aadhaarNumber" ? "Aadhaar number" : "PAN number"}
          maxLength={name === "aadhaarNumber" ? 12 : 10}
          keyboardType={name === "aadhaarNumber" ? "number-pad" : "default"}
          value={field.value || ""} autoCapitalize="characters" autoCorrect={false}
          onChangeText={text => field.onChange(name === "aadhaarNumber" ? text.replace(/\D/g, "") : text.toUpperCase())}
          onBlur={field.onBlur} error={!!fieldState.error} />
        {!!fieldState.error && <Text style={{ color: colors.error }}>{fieldState.error.message}</Text>}
      </View>
    )} />
  );
  return (
    <View>
      <View style={{ borderRadius: 16, padding: 16, backgroundColor: colors.secondaryContainer }}>
        <Text variant="titleMedium" style={{ color: colors.onSecondaryContainer, fontWeight: "700" }}>
          KYC · {status.replace(/_/g, " ")}
        </Text>
        {status === "REJECTED" && !!rejection && <Text style={{ color: colors.error, marginTop: 6 }}>{rejection}</Text>}
        <Text style={{ marginVertical: 10, color: colors.onSecondaryContainer }}>{count} of {keys.length} documents uploaded</Text>
        <ProgressBar progress={count / keys.length} color={colors.primary} style={{ borderRadius: 4, height: 6 }} />
      </View>
      <Text variant="bodyMedium" style={{ color: colors.onSurfaceVariant, marginTop: 12 }}>
        Keep all four corners visible. Upload a clear photo or PDF up to 10 MB per file.
      </Text>
      {title("Aadhaar details")}
      {number("aadhaarNumber")}
      {file("aadhaarFront")}
      {file("aadhaarBack")}
      {title("PAN details")}
      {number("panNumber")}
      {file("panCard")}
      {title(freelance ? "Address verification" : "Business and address")}
      {additional.map(file)}
    </View>
  );
}
