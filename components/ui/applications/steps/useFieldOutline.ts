import { useState } from "react";
import { useTheme } from "react-native-paper";

export function useFieldOutline() {
  const { colors, dark } = useTheme();
  const [focused, setFocused] = useState<string | null>(null);

  function outline(active: boolean, error?: unknown) {
    return {
      borderRadius: 12,
      borderWidth: 1.25,
      borderColor: error
        ? colors.error
        : active
          ? colors.primary
          : dark ? "#59677E" : "#B1BED2",
      backgroundColor: colors.surface,
    };
  }

  function focusProps(key: string, markTouched?: () => void) {
    return {
      onFocus: () => setFocused(key),
      onBlur: () => {
        setFocused(current => current === key ? null : current);
        markTouched?.();
      },
    };
  }

  return { focused, outline, focusProps };
}
