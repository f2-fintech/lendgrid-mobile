import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { Buffer } from "buffer";
import Constants from "expo-constants";
import { router } from "expo-router";

type Issuer = "partner" | "employee";
type Session = { issuer: Issuer; refresh: string; tag: string };
const key = "lendgrid.mobile.session.v1";
const extra = Constants.expoConfig?.extra;
const bases = {
  partner: (process.env.EXPO_PUBLIC_GRAPHQL_HTTP_URL ?? extra?.GRAPHQL_HTTP_URL ?? "")
    .replace(/\/graphql\/?$/, ""),
  employee: process.env.EXPO_PUBLIC_ADMIN_API_URL ?? extra?.ADMIN_API_URL,
};

function endpoint(issuer: Issuer, action: string) {
  const base = bases[issuer];
  if (!base || (!__DEV__ && !base.startsWith("https://"))) throw new Error("Session server unavailable");
  return base.replace(/\/$/, "") + "/mobile-session/" + action;
}

// Older native builds may not include SecureStore. Never persist renewal credentials in AsyncStorage.
const vault = () => require("expo-secure-store") as typeof import("expo-secure-store");
async function canUseVault() {
  try { return await vault().isAvailableAsync(); } catch { return false; }
}
const tag = (access: string) => access.slice(-32);
async function read() {
  const raw = await vault().getItemAsync(key);
  return raw ? JSON.parse(raw) as Session : null;
}
async function write(access: string, refresh: string, issuer: Issuer) {
  await vault().setItemAsync(key, JSON.stringify({ issuer, refresh, tag: tag(access) }));
}
let generation = 0;
export function sessionGeneration() { return generation; }
let publish: (token: string | null) => void = () => {};
export function onSessionToken(listener: typeof publish) { publish = listener; }

// Serialize storage commits so an older response cannot restore a signed-out user.
let queue = Promise.resolve();
function serial<T>(fn: () => Promise<T>) {
  const task = queue.then(fn);
  queue = task.then(() => {}, () => {});
  return task;
}
async function revoke(session: Session) {
  try {
    await axios.post(endpoint(session.issuer, "logout"), { refresh_token: session.refresh }, { timeout: 6000 });
  } catch { /* Local logout must also work offline. */ }
}

export function endMobileSession() {
  generation++;
  return serial(async () => {
    const previous = await read().catch(() => null);
    await AsyncStorage.multiRemove(["token", "omsToken", "accessToken"]);
    publish(null);
    try { await vault().deleteItemAsync(key); } catch { /* no native vault */ }
    if (previous) void revoke(previous);
  });
}

let social: { access: string; refresh: string } | undefined;
export function rememberSocialRefresh(access: string, refresh: string) {
  social = { access, refresh };
}

export function startMobileSession(access: string, refresh: string | undefined, issuer: Issuer) {
  generation++;
  return serial(async () => {
    const previous = await read().catch(() => null);
    if (social?.access === access) refresh = social.refresh;
    social = undefined;
    if (previous && previous.refresh !== refresh) void revoke(previous);
    try {
      if (refresh) await write(access, refresh, issuer);
      else await vault().deleteItemAsync(key);
    } catch { console.warn("Session renewal needs native SecureStore support"); }
    await AsyncStorage.setItem("token", access);
    publish(access);
  });
}

function expiresAt(access: string) {
  try {
    const { exp } = JSON.parse(Buffer.from(access.split(".")[1], "base64").toString());
    return typeof exp === "number" ? exp * 1000 : Infinity;
  } catch { return Infinity; }
}

async function expired(access: string): Promise<never> {
  await serial(async () => {
    if (await AsyncStorage.getItem("token") !== access) return;
    await AsyncStorage.multiRemove(["token", "omsToken", "accessToken"]);
    generation++;
    publish(null);
    try { await vault().deleteItemAsync(key); } catch { /* no native vault */ }
    router.replace("/(auth)/signin");
  });
  throw new Error("Please sign in again");
}

async function renew(access: string) {
  const expiry = expiresAt(access);
  let session: Session | null;
  try { session = await read(); } catch {
    if (expiry > Date.now()) return access;
    if (!(await canUseVault())) return expired(access);
    throw new Error("Unlock your device to reconnect");
  }
  if (!session || session.tag !== tag(access)) {
    if (expiry <= Date.now()) return expired(access);
    return access;
  }
  let data;
  try {
    const res = await axios.post(endpoint(session.issuer, "refresh"),
      { refresh_token: session.refresh }, { timeout: 15000 });
    data = res.data;
    if (!data?.access_token || !data?.refresh_token) throw new Error();
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) return expired(access);
    if (expiry > Date.now()) return access;
    throw new Error("Session refresh unavailable. Check your connection and retry.");
  }
  return serial(async () => {
    if (await AsyncStorage.getItem("token") !== access) {
      void revoke({ ...session, refresh: data.refresh_token });
      throw new Error("Session changed");
    }
    await write(data.access_token, data.refresh_token, session.issuer);
    await AsyncStorage.setItem("token", data.access_token);
    publish(data.access_token);
    return data.access_token as string;
  });
}

let inflight: { access: string; task: Promise<string> } | undefined;
export async function activeToken(rejected?: string): Promise<string | null> {
  const access = await AsyncStorage.getItem("token");
  if (!access) return null;
  if (rejected && rejected !== access) return null;
  if (!rejected && expiresAt(access) > Date.now() + 90000) return access;
  if (inflight?.access === access) return inflight.task;
  const task = renew(access).finally(() => {
    if (inflight?.task === task) inflight = undefined;
  });
  inflight = { access, task };
  return task;
}
