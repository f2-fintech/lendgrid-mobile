import { useAppConfig } from "@/contexts/ConfigContext";
import { useRef, useState } from "react";
import { RefreshControl } from "react-native";
import { useTheme } from "react-native-paper";

// Static pages and forms update server-controlled settings without remounting inputs.
export function usePageRefresh(reload?: () => Promise<unknown> | void) {
  const { refreshConfig } = useAppConfig();
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const running = useRef(false);
  async function refresh() {
    if (running.current) return;
    running.current = true;
    setRefreshing(true);
    try {
      await (reload ?? refreshConfig)();
    } catch {
      // Data hooks retain the previous result and expose their own retry state.
      console.warn("Page refresh failed");
    } finally {
      setRefreshing(false);
      running.current = false;
    }
  }
  return <RefreshControl refreshing={refreshing} onRefresh={refresh}
    colors={[colors.primary]} tintColor={colors.primary} progressBackgroundColor={colors.surface} />;
}
