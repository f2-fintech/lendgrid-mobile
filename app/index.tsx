import { isSourcerDesignation } from "@/apis/modules/OmsAuth.api";
import { setGraphqlAuthToken } from "@/apis/config/graphql_Notification_Client";
import { ROUTES } from "@/assets/constants/routes";
import CustomSplashScreen from "@/components/common/CustomSplashScreen";
import { decodeJwt } from "@/lib/utils/utils";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Linking from "expo-linking";

const parseReferralUrl = (urlStr: string) => {
  if (!urlStr) return null;
  const match = RegExp('[?&]ref=([^&\\s#]*)').exec(urlStr);
  if (!match) return null;
  const ref = decodeURIComponent(match[1].replace(/\+/g, ' ')).trim();
  if (!ref) return null;

  const extractParam = (param: string) => {
    const m = RegExp('[?&]' + param + '=([^&\\s#]*)').exec(urlStr);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')).trim() : '';
  };

  const refType = extractParam('type');
  const cName = extractParam('c_name') || extractParam('company_name') || extractParam('companyName');
  const name = extractParam('name') || extractParam('fullName') || extractParam('full_name');
  const email = extractParam('email');

  return { ref, refType, cName, name, email };
};

export default function Index() {
  const [nextRoute, setNextRoute] = useState<string>(ROUTES.signin);
  const [isAuthReady, setIsAuthReady] = useState(false);

  useEffect(() => {
    let alive = true;

    const checkUser = async () => {
      try {
        // 1. Check for active incoming Deep Link (e.g. lendgridmobile://signup?ref=... or https://lendgrid.in/signup?ref=...)
        try {
          const initialUrl = await Linking.getInitialURL();
          if (initialUrl) {
            const parsed = parseReferralUrl(initialUrl);
            if (parsed?.ref) {
              await AsyncStorage.multiSet([
                ["referralCode", parsed.ref],
                ["referralType", parsed.refType || ""],
                ["parentCompanyName", parsed.cName || ""],
              ]);

              const query = `ref=${encodeURIComponent(parsed.ref)}${parsed.refType ? `&type=${encodeURIComponent(parsed.refType)}` : ''}${parsed.cName ? `&c_name=${encodeURIComponent(parsed.cName)}` : ''}${parsed.name ? `&name=${encodeURIComponent(parsed.name)}` : ''}${parsed.email ? `&email=${encodeURIComponent(parsed.email)}` : ''}`;
              if (!alive) return;
              setNextRoute(`/(auth)/signup?${query}`);
              setIsAuthReady(true);
              return;
            }
          }
        } catch (linkErr) {
          console.warn("Failed to check initial deep link URL", linkErr);
        }

        const token = await AsyncStorage.getItem("token");
        const userType = await AsyncStorage.getItem("userType");

        setGraphqlAuthToken(token || null);

        if (!alive) return;

        if (token) {
          const claims = decodeJwt(token);
          const role = String(claims?.role || "").toLowerCase();
          const authSource = await AsyncStorage.getItem("authSource");
          const isEmployee =
            String(authSource || claims?.source || "").toLowerCase() === "oms" &&
            role !== "aggregator_admin" &&
            role !== "aggregator_member";

          if (isEmployee && isSourcerDesignation(claims?.designation)) {
            await AsyncStorage.multiRemove([
              "token",
              "refreshToken",
              "user",
              "companyId",
              "userType",
              "userId",
              "authSource",
              "selectedCompanyId",
              "selectedAggregatorId",
            ]);
            setGraphqlAuthToken(null);
            setNextRoute(ROUTES.signin);
          } else {
            if (role === "aggregator_member") {
              await AsyncStorage.multiSet([
                ["userType", "sales"],
                ["authSource", "oms"],
              ]);
            }

            if (
              userType === "sales" ||
              role === "aggregator_member" ||
              role === "sales" ||
              role === "lendgrid_sales"
            ) {
              setNextRoute("/(tab)/tickets");
            } else if (userType === "oms_viewer") {
              setNextRoute("/(tab)/oms-partners");
            } else {
              setNextRoute(ROUTES.Dashboard);
            }
          }
        } else {
          // If no token, check for a deferred deep link (Play Install Referrer)
          if (Platform.OS === 'android') {
            try {
              const Application = await import('expo-application');
              const referrer = await Application.getInstallReferrerAsync();
              if (referrer) {
                const parsed = parseReferralUrl('?' + referrer);
                if (parsed?.ref) {
                  await AsyncStorage.multiSet([
                    ["referralCode", parsed.ref],
                    ["referralType", parsed.refType || ""],
                    ["parentCompanyName", parsed.cName || ""],
                  ]);

                  const processed = await AsyncStorage.getItem("processedReferrer");
                  if (processed !== parsed.ref) {
                    await AsyncStorage.setItem("processedReferrer", parsed.ref);
                    const query = `ref=${encodeURIComponent(parsed.ref)}${parsed.refType ? `&type=${encodeURIComponent(parsed.refType)}` : ''}${parsed.cName ? `&c_name=${encodeURIComponent(parsed.cName)}` : ''}${parsed.name ? `&name=${encodeURIComponent(parsed.name)}` : ''}`;
                    setNextRoute(`/(auth)/signup?${query}`);
                    setIsAuthReady(true);
                    return;
                  }
                }
              }
            } catch (e) {
              console.warn("Failed to get Play Install Referrer", e);
            }
          }

          // Fallback: Check clipboard for referral link
          try {
            const hasString = await Clipboard.hasStringAsync();
            if (hasString) {
              const clipboardContent = await Clipboard.getStringAsync();
              if (clipboardContent && (clipboardContent.includes("/signup?ref=") || clipboardContent.includes("lendgrid.in/signup") || clipboardContent.includes("lendgridmobile://"))) {
                const parsed = parseReferralUrl(clipboardContent);
                if (parsed?.ref) {
                  const processed = await AsyncStorage.getItem("processedClipboardRef");
                  if (processed !== parsed.ref) {
                    await AsyncStorage.setItem("processedClipboardRef", parsed.ref);
                    await AsyncStorage.multiSet([
                      ["referralCode", parsed.ref],
                      ["referralType", parsed.refType || ""],
                      ["parentCompanyName", parsed.cName || ""],
                    ]);

                    const query = `ref=${encodeURIComponent(parsed.ref)}${parsed.refType ? `&type=${encodeURIComponent(parsed.refType)}` : ''}${parsed.cName ? `&c_name=${encodeURIComponent(parsed.cName)}` : ''}${parsed.name ? `&name=${encodeURIComponent(parsed.name)}` : ''}`;
                    setNextRoute(`/(auth)/signup?${query}`);
                    setIsAuthReady(true);
                    return;
                  }
                }
              }
            }
          } catch (e) {
            console.warn("Clipboard fallback failed", e);
          }

          // Check if there is an unconsumed referral saved in AsyncStorage
          try {
            const [storedRef, storedType, storedCName] = await Promise.all([
              AsyncStorage.getItem("referralCode"),
              AsyncStorage.getItem("referralType"),
              AsyncStorage.getItem("parentCompanyName"),
            ]);
            if (storedRef) {
              const query = `ref=${encodeURIComponent(storedRef)}${storedType ? `&type=${encodeURIComponent(storedType)}` : ''}${storedCName ? `&c_name=${encodeURIComponent(storedCName)}` : ''}`;
              setNextRoute(`/(auth)/signup?${query}`);
              setIsAuthReady(true);
              return;
            }
          } catch {}

          // Default to sign-in if no valid referrer found
          setNextRoute(ROUTES.signin);
        }
      } catch {
        setGraphqlAuthToken(null);
        if (!alive) return;
        setNextRoute(ROUTES.signin);
      } finally {
        if (alive) setIsAuthReady(true);
      }
    };

    checkUser();

    return () => {
      alive = false;
    };
  }, []);

  return (
    <CustomSplashScreen
      nextRoute={nextRoute}
      isReady={isAuthReady}
      repeatCount={1}
      iconDurationMs={800}
      holdMs={300}
    />
  );
}
