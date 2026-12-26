import { Controller, useFormContext } from "react-hook-form";
import { View } from "react-native";
import { Text, TextInput, useTheme } from "react-native-paper";

type Props = {
  uiState?: { isEditMode: boolean; activeTab: string; flush?: () => void };
};

export default function BankingTab({ uiState }: Props) {
  const theme = useTheme();
  const isEditMode = !!uiState?.isEditMode;
  const {
    control,
    formState: { errors },
  } = useFormContext();

  return (
    <View>
      <Text
        variant="headlineSmall"
        style={{ fontWeight: "700", marginBottom: 6 }}
      >
        Banking Details
      </Text>

      <Text
        variant="bodyMedium"
        style={{ marginBottom: 22, color: theme.colors.onSurfaceVariant }}
      >
        Enter your primary account details for payouts.
      </Text>

      <Controller
        control={control}
        name="accountHolderName"
        render={({ field }) => (
          <TextInput

            label="Account Holder Name"
            mode="outlined"
            value={field.value || ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            editable={isEditMode}
            style={{ marginBottom: 4 }}
          />
        )}
      />
      {errors.accountHolderName && (
        <Text
          style={{ color: theme.colors.error, marginBottom: 16, fontSize: 12 }}
        >
          {errors.accountHolderName.message as any}
        </Text>
      )}

      <Controller
        control={control}
        name="accountNumber"
        render={({ field }) => (
          <TextInput
            label="Account Number"
            maxLength={18}
            mode="outlined"
            value={field.value || ""}
            onChangeText={field.onChange}
            onBlur={() => { field.onBlur(); uiState?.flush?.(); }}
            keyboardType="number-pad"
            editable={isEditMode}
            style={{ marginBottom: 4 }}
          />
        )}
      />
      {!!errors.accountNumber && <Text style={{ color: theme.colors.error, marginBottom: 12 }}>{String(errors.accountNumber.message)}</Text>}

      <Controller
        control={control}
        name="ifscCode"
        render={({ field }) => (
          <TextInput
            label="IFSC Code"
            maxLength={11}
            mode="outlined"
            value={field.value || ""}
            onChangeText={(t) => field.onChange(t.toUpperCase())}
            onBlur={field.onBlur}
            autoCapitalize="characters"
            editable={isEditMode}
            style={{ marginBottom: 4 }}
          />
        )}
      />
      {!!errors.ifscCode && <Text style={{ color: theme.colors.error, marginBottom: 12 }}>{String(errors.ifscCode.message)}</Text>}

      <Controller
        control={control}
        name="bankName"
        render={({ field }) => (
          <TextInput
            label="Bank Name"
            mode="outlined"
            value={field.value || ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            editable={isEditMode}
            style={{ marginBottom: 4 }}
          />
        )}
      />
      {!!errors.bankName && <Text style={{ color: theme.colors.error, marginBottom: 12 }}>{String(errors.bankName.message)}</Text>}

      <View style={{ height: 50 }} />
    </View>
  );
}
