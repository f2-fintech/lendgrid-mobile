// axiosConfig.ts
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import Constants from "expo-constants";
import { activeToken } from "./mobileSession";

const extra = Constants.expoConfig?.extra as any;

// GraphQL (Nest + Mongo)
export const gqlApi = axios.create({
  baseURL: process.env.EXPO_PUBLIC_GRAPHQL_HTTP_URL ?? extra?.GRAPHQL_HTTP_URL,
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
  },
});

// REST (Admin + MySQL)
export const restApi = axios.create({
  baseURL: process.env.EXPO_PUBLIC_ADMIN_API_URL ?? extra?.ADMIN_API_URL, // EXPO_PUBLIC_ADMIN_API_URL = http://192.168.1.10:3001/api/v1
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
  },
});

export const coreApi = axios.create({
  baseURL: process.env.EXPO_PUBLIC_CORE_REST_URL ?? extra?.CORE_REST_URL, //  http://192.168.1.46:8080/api/v1
  timeout: 20000,
  headers: { "Content-Type": "application/json" },
});

// Attach token + companyId to BOTH instances
[gqlApi, restApi, coreApi].forEach((instance) => {
  instance.interceptors.request.use(async (config) => {
    const login = (instance === restApi && config.url === "/login") ||
      (instance === gqlApi && /\blogin\s*\(/.test(config.data?.query ?? ""));
    if (login) config.headers["X-LendGrid-Mobile"] = "1";
    const token = login ? null : await activeToken();
    const companyId = await AsyncStorage.getItem("companyId");
    const isAllCompanyScope = (config.params as any)?._cid === "all";

    config.headers = config.headers || {};
    if (token) config.headers.Authorization = `Bearer ${token}`;

    //  backend is reading req.headers.companyid.
    //  Keep request-level overrides, e.g. OMS sales list uses companyid=all.
    if (
      companyId &&
      !isAllCompanyScope &&
      !(config.headers as any)["companyid"] &&
      !(config.headers as any)["Companyid"]
    ) {
      (config.headers as any)["companyid"] = companyId;
    }

    if (isAllCompanyScope) {
      delete (config.headers as any)["companyid"];
      delete (config.headers as any)["Companyid"];
    }

    // FULL URL LOGGER (baseURL + path + query)
    // const fullUrl =
    //   (config.baseURL || "") +
    //   (config.url || "") +
    //   (config.params
    //     ? "?" + new URLSearchParams(config.params as any).toString()
    //     : "");

    // console.log("➡️ [API REQUEST]", fullUrl, {
    //   companyIdHeader: companyId,
    //   hasToken: !!token,
    // });

    return config;
  });

  instance.interceptors.response.use(
    async response => {
      const raw = response.headers["x-mobile-refresh"];
      const login = response.data?.data?.login ?? response.data?.data;
      if (raw && login?.access_token) login.refresh_token = raw;
      const gqlError = response.data?.errors?.[0];
      if (instance === gqlApi && (gqlError?.extensions?.code === "UNAUTHENTICATED" || gqlError?.message === "Unauthorized")) {
        const auth = response.config.headers.Authorization;
        if (typeof auth === "string") await activeToken(auth.slice(7));
      }
      return response;
    },
    async error => {
      const config = error.config;
      const auth = config?.headers?.Authorization;
      // Never replay a write. A 401 from a secondary service is not a logout.
      if (error.response?.status === 401 && typeof auth === "string" && !config._retried) {
        const previous = auth.slice(7);
        const token = await activeToken(previous);
        if (token && token !== previous && config.method === "get") {
          config._retried = true;
          return instance.request(config);
        }
      }
      return Promise.reject(error);
    }
  );
});
