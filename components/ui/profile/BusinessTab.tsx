import { useState } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { TouchableOpacity, View } from "react-native";
import { Menu, Text, TextInput, useTheme } from "react-native-paper";

/* ------------------------------------------
   BUSINESS TYPE CONSTANTS
------------------------------------------- */
const BUSINESS_TYPES = [
  {
    label: "PRIVATE LIMITED",
    value: "PRIVATE_LIMITED",
    icon: "office-building",
  },
  { label: "PUBLIC LIMITED", value: "PUBLIC_LIMITED", icon: "bank" },
  { label: "PROPRIETORSHIP", value: "PROPRIETORSHIP", icon: "account" },
  { label: "PARTNERSHIP", value: "PARTNERSHIP", icon: "account-group" },
  { label: "LLP", value: "LLP", icon: "briefcase" },
];

const getLabel = (value?: string) =>
  BUSINESS_TYPES.find((b) => b.value === value)?.label || "";

type Props = {
  uiState?: { isEditMode: boolean; activeTab: string };
};

export default function BusinessTab({ uiState }: Props) {
  const theme = useTheme();
  const isEditMode = !!uiState?.isEditMode;
  const {
    control,
    formState: { errors },
  } = useFormContext();

  const [menuVisible, setMenuVisible] = useState(false);
  const [menuKey, setMenuKey] = useState(0);

  return (
    <View>
      {/* ---------------- HEADER ---------------- */}
      <Text
        variant="headlineSmall"
        style={{ fontWeight: "700", marginBottom: 6 }}
      >
        Business Details
      </Text>

      <Text
        variant="bodyMedium"
        style={{ marginBottom: 22, color: theme.colors.onSurfaceVariant }}
      >
        Provide official company and registered office information.
      </Text>

      {/* ---------------- COMPANY NAME ---------------- */}
      <Controller
        control={control}
        name="companyName"
        render={({ field }) => (
          <TextInput

            label="Registered Company Name"
            value={field.value || ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            mode="outlined"
            editable={isEditMode}
            style={{ marginBottom: 4 }}
          />
        )}
      />
      {errors.companyName && (
        <Text
          style={{ color: theme.colors.error, marginBottom: 16, fontSize: 12 }}
        >
          {errors.companyName.message as any}
        </Text>
      )}

      {/* ---------------- BUSINESS TYPE (Dropdown) ---------------- */}
      <View style={{ marginBottom: 4 }}>
        <Controller
          control={control}
          name="businessType"
          render={({ field }) => (
            <Menu
              key={menuKey}
              visible={menuVisible}
              onDismiss={() => {
                setMenuVisible(false);
                setMenuKey((k) => k + 1);
              }}
              anchor={
                <TouchableOpacity
                  onPress={() => isEditMode && setMenuVisible(true)}
                  disabled={!isEditMode}
                >
                  <View pointerEvents="none">
                    <TextInput
                      label="Business Type"
                      mode="outlined"
                      value={getLabel(field.value)}
                      editable={false}
                      left={
                        <TextInput.Icon
                          icon={
                            BUSINESS_TYPES.find((t) => t.value === field.value)
                              ?.icon || "domain"
                          }
                        />
                      }
                      right={
                        <TextInput.Icon
                          icon={menuVisible ? "chevron-up" : "chevron-down"}
                        />
                      }
                    />
                  </View>
                </TouchableOpacity>
              }
            >
              {BUSINESS_TYPES.map((item) => (
                <Menu.Item
                  key={item.value}
                  onPress={() => {
                    field.onChange(item.value);
                    setMenuVisible(false);
                    setMenuKey((k) => k + 1);
                  }}
                  title={item.label}
                  leadingIcon={item.icon}
                />
              ))}
            </Menu>
          )}
        />
      </View>

      {errors.businessType && (
        <Text
          style={{ color: theme.colors.error, marginBottom: 16, fontSize: 12 }}
        >
          {errors.businessType.message as any}
        </Text>
      )}

      {/* ---------------- CIN NUMBER ---------------- */}
      <Controller
        control={control}
        name="cinNumber"
        render={({ field }) => (
          <TextInput
            label="CIN Number (Required for Pvt Ltd, Public Ltd, LLP)"
            value={field.value || ""}
            onChangeText={text => field.onChange(text.toUpperCase())}
            onBlur={field.onBlur}
            autoCapitalize="characters"
            mode="outlined"
            editable={isEditMode}
            style={{ marginBottom: 4 }}
          />
        )}
      />
      {errors.cinNumber && (
        <Text
          style={{ color: theme.colors.error, marginBottom: 16, fontSize: 12 }}
        >
          {errors.cinNumber.message as any}
        </Text>
      )}

      {/* ---------------- GST + PAN ---------------- */}
      <View style={{ flexDirection: "row", gap: 12 }}>
        {/* GST */}
        <View style={{ flex: 1 }}>
          <Controller
            control={control}
            name="gstNumber"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="GST Number"
                value={value}
                onChangeText={(text) => onChange(text.toUpperCase())}
                onBlur={onBlur}
                mode="outlined"
                autoCapitalize="characters"
                editable={isEditMode}
                style={{ marginBottom: 4 }}
              />
            )}
          />
          {errors.gstNumber && (
            <Text
              style={{
                color: theme.colors.error,
                marginBottom: 16,
                fontSize: 12,
              }}
            >
              {errors.gstNumber.message as any}
            </Text>
          )}
        </View>

        {/* PAN */}
        <View style={{ flex: 1 }}>
          <Controller
            control={control}
            name="panNumber"
            render={({ field }) => (
              <TextInput
                label="PAN Number"
                value={field.value || ""}
                onChangeText={text => field.onChange(text.toUpperCase())}
                onBlur={field.onBlur}
                autoCapitalize="characters"
                mode="outlined"
                editable={isEditMode}
                style={{ marginBottom: 4 }}
              />
            )}
          />
          {errors.panNumber && (
            <Text
              style={{
                color: theme.colors.error,
                marginBottom: 16,
                fontSize: 12,
              }}
            >
              {errors.panNumber.message as any}
            </Text>
          )}
        </View>
      </View>

      {/* ---------------- TAN + PINCODE ---------------- */}
      <View style={{ flexDirection: "row", gap: 12 }}>
        {/* TAN */}
        <View style={{ flex: 1 }}>
          <Controller
            control={control}
            name="tanNumber"
            render={({ field }) => (
              <TextInput
                label="TAN Number"
                value={field.value || ""}
                onChangeText={text => field.onChange(text.toUpperCase())}
                onBlur={field.onBlur}
                autoCapitalize="characters"
                mode="outlined"
                editable={isEditMode}
                style={{ marginBottom: 4 }}
              />
            )}
          />
          {errors.tanNumber && (
            <Text
              style={{
                color: theme.colors.error,
                marginBottom: 16,
                fontSize: 12,
              }}
            >
              {errors.tanNumber.message as any}
            </Text>
          )}
        </View>

        {/* PINCODE */}
        <View style={{ flex: 1 }}>
          <Controller
            control={control}
            name="pincode"
            render={({ field }) => (
              <TextInput
                label="Pincode"
                value={field.value || ""}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                mode="outlined"
                keyboardType="number-pad"
                maxLength={6}
                editable={isEditMode}
                style={{ marginBottom: 4 }}
              />
            )}
          />
          {errors.pincode && (
            <Text
              style={{
                color: theme.colors.error,
                marginBottom: 16,
                fontSize: 12,
              }}
            >
              {errors.pincode.message as any}
            </Text>
          )}
        </View>
      </View>

      {/* ---------------- CITY + STATE ---------------- */}
      <View style={{ flexDirection: "row", gap: 12 }}>
        {/* CITY */}
        <View style={{ flex: 1 }}>
          <Controller
            control={control}
            name="city"
            render={({ field }) => (
              <TextInput
                label="City"
                value={field.value || ""}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                editable={isEditMode}
                mode="outlined"
                style={{ marginBottom: 4 }}
              />
            )}
          />
          {errors.city && (
            <Text
              style={{
                color: theme.colors.error,
                marginBottom: 16,
                fontSize: 12,
              }}
            >
              {errors.city.message as any}
            </Text>
          )}
        </View>

        {/* STATE */}
        <View style={{ flex: 1 }}>
          <Controller
            control={control}
            name="state"
            render={({ field }) => (
              <TextInput
                label="State"
                value={field.value || ""}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                editable={isEditMode}
                mode="outlined"
                style={{ marginBottom: 4 }}
              />
            )}
          />
          {errors.state && (
            <Text
              style={{
                color: theme.colors.error,
                marginBottom: 16,
                fontSize: 12,
              }}
            >
              {errors.state.message as any}
            </Text>
          )}
        </View>
      </View>

      {/* ---------------- REGISTERED ADDRESS ---------------- */}
      <Controller
        control={control}
        name="registeredAddress"
        render={({ field }) => (
          <TextInput
            label="Registered Address"
            value={field.value || ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            mode="outlined"
            multiline
            numberOfLines={3}
            editable={isEditMode}
            style={{ marginBottom: 4 }}
          />
        )}
      />
      {errors.registeredAddress && (
        <Text
          style={{ color: theme.colors.error, marginBottom: 16, fontSize: 12 }}
        >
          {errors.registeredAddress.message as any}
        </Text>
      )}

      {/* ---------------- WEBSITE URL ---------------- */}
      <Controller
        control={control}
        name="websiteUrl"
        render={({ field }) => (
          <TextInput
            label="Website URL"
            value={field.value || ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            mode="outlined"
            keyboardType="url"
            editable={isEditMode}
            style={{ marginBottom: 4 }}
          />
        )}
      />
      {errors.websiteUrl && (
        <Text
          style={{ color: theme.colors.error, marginBottom: 30, fontSize: 12 }}
        >
          {errors.websiteUrl.message as any}
        </Text>
      )}
    </View>
  );
}
