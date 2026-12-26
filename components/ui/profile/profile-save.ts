// Only user-editable fields belong here. In particular, never replay a fetched
// KYC decision, verified flag, commission or payout total as part of an edit.
const profileFields = [
  "companyName", "businessType", "cinNumber", "gstNumber", "panNumber",
  "tanNumber", "pincode", "city", "state", "registeredAddress", "websiteUrl",
  "accountHolderName", "accountNumber", "ifscCode", "bankName", "aadhaarNumber",
];
const personal = ["firstName", "lastName", "phone", "email"];
export type SaveState = { pending: boolean; failed: string[]; invalid: string[]; saved: boolean };
export type Patch = { target: "user" | "aggregator"; field: string; value: string | null };

export function editPatch(name: string, values: Record<string, unknown>): Patch | undefined {
  if (!personal.includes(name) && !profileFields.includes(name)) return;
  const read = (key: string) => String(values[key] ?? "").trim();
  if (name === "firstName" || name === "lastName") {
    return { target: "user", field: "username", value: [read("firstName"), read("lastName")].filter(Boolean).join(" ") };
  }
  if (name === "phone" || name === "email") {
    return { target: "user", field: name === "phone" ? "contact" : name, value: read(name) };
  }
  return { target: "aggregator", field: name, value: read(name) || null };
}

// Each field owns one trailing timer and at most one in-flight request.
// A long burst of typing must not postpone ordinary edits indefinitely.
const IDLE_MS = 700;
const MAX_WAIT_MS = 3000;
const MIN_INTERVAL_MS = 1200;
const SETTLE_MS = 1500;

export function createDraft(
  write: (patch: Patch) => Promise<void>,
  notify: (state: SaveState) => void,
) {
  type Queued = { patch: Patch; since: number; timer?: ReturnType<typeof setTimeout> };
  const pending = new Map<string, Queued>();
  const failed = new Map<string, Patch>();
  const invalid = new Set<string>();
  const running = new Map<string, Patch>();
  const lastStart = new Map<string, number>();
  let saved = false;
  const report = () => notify({
    pending: pending.size + running.size > 0,
    failed: [...failed.keys()], invalid: [...invalid], saved,
  });

  async function send(key: string) {
    const queued = pending.get(key);
    if (!queued || queued.timer !== undefined || running.has(key)) return;
    const { patch } = queued;
    pending.delete(key);
    running.set(key, patch);
    lastStart.set(key, Date.now());
    try {
      await write(patch);
      saved = true;
    } catch {
      if (!pending.has(key) && !invalid.has(key)) failed.set(key, patch);
    } finally {
      running.delete(key);
      report();
      // The latest edit may already be due after a slow response.
      void send(key);
    }
  }

  function flush() {
    for (const [key, queued] of pending) {
      clearTimeout(queued.timer);
      queued.timer = undefined;
      void send(key);
    }
  }

  return {
    change(patch: Patch, valid: boolean) {
      const key = patch.field;
      const previous = pending.get(key);
      clearTimeout(previous?.timer);
      pending.delete(key);
      failed.delete(key);
      if (!valid) {
        invalid.add(key);
        report();
        return;
      }
      invalid.delete(key);
      if (running.get(key)?.value === patch.value) {
        report();
        return;
      }
      const now = Date.now();
      // A prefix can itself be a valid account number or login email. Wait
      // for a pause for these and for clears, even if the field stays focused.
      const settle = key === "accountNumber" || key === "email" || patch.value === null;
      const since = previous && previous.patch.value !== null ? previous.since : now;
      const due = settle ? now + SETTLE_MS : Math.min(now + IDLE_MS, since + MAX_WAIT_MS);
      const earliest = (lastStart.get(key) ?? -Infinity) + MIN_INTERVAL_MS;
      const queued: Queued = { patch, since };
      pending.set(key, queued);
      queued.timer = setTimeout(() => {
        queued.timer = undefined;
        void send(key);
      }, Math.max(0, Math.max(due, earliest) - now));
      report();
    },
    retry() {
      for (const [key, patch] of failed) pending.set(key, { patch, since: Date.now() });
      failed.clear();
      flush();
      report();
    },
    flush,
  };
}

export type PickedFile = { uri: string; name: string; type: string };
export type FileStage = "uploading" | "saving" | "error";
export function remoteFile(raw?: string | null) {
  return raw && /^https:\/\/[^/\s]+\/.+/i.test(raw) ? raw : null;
}

// If only the profile mutation fails, retry it with the existing remote URL.
export function fileJob(
  file: PickedFile | null,
  upload: (asset: PickedFile) => Promise<string>,
  persist: (url: string | null) => Promise<void>,
) {
  let url: string | null = null;
  return async (stage: (value: FileStage) => void) => {
    if (file && !url) {
      stage("uploading");
      url = remoteFile(await upload(file));
      if (!url) throw new Error("Missing upload URL");
    }
    stage("saving");
    await persist(url);
  };
}
