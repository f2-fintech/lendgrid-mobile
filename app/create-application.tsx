import { AppsHeaderRight } from "@/components/common/AppHeader";
import MultiStepApplicationForm from "@/components/ui/applications/MultiStepApplicationForm";
import { useAppConfig } from "@/contexts/ConfigContext";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useLayoutEffect } from "react";
import { TouchableOpacity, View } from "react-native";
import { useTheme } from "react-native-paper";

export default function CreateApplicationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    loanType?: string;
    loanCategory?: "secured" | "unsecured";
    productId?: string;
    companyId?: string;
    partnerName?: string;
    customerId?: string;
    applicationId?: string;
    editMode?: string;
  }>();
  const navigation = useNavigation();
  const theme = useTheme();
  const { config } = useAppConfig();

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: true,
      title:
        params.editMode === "true"
          ? "Edit Application"
          : params.partnerName
          ? `Apply: ${params.partnerName}`
          : config.isReviewMode
          ? `Create ${config.terminology.loanWord}`
          : "Create Application",

      headerStyle: { backgroundColor: theme.colors.background },
      headerTintColor: theme.colors.onSurface,
      headerTitleStyle: { fontWeight: "700", fontSize: 18 },

      headerLeft: () => (
        <TouchableOpacity
          onPress={() => router.back()}
          style={{ marginLeft: 5, marginRight: 15 }}
          activeOpacity={0.7}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={theme.colors.onSurface}
          />
        </TouchableOpacity>
      ),

      headerRight: () => <AppsHeaderRight />,
    });
  }, [
    navigation,
    router,
    theme.colors.background,
    theme.colors.onSurface,
    config.isReviewMode,
    config.terminology.loanWord,
    params.partnerName,
    params.editMode,
  ]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <MultiStepApplicationForm
        showHeader={false as any}
        initialLoanType={params.loanType}
        initialLoanCategory={params.loanCategory}
        guestCompanyId={params.companyId}
        partnerName={params.partnerName}
        editMode={params.editMode === "true"}
        initialCustomerId={params.customerId}
        initialApplicationId={params.applicationId}
        onClose={() => router.back()}
        onSuccess={() => {
          if (params.companyId) {
            router.back();
          } else {
            router.replace("/applications");
          }
        }}
      />
    </View>
  );
}
