import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Keyboard } from "react-native";
import type { UseFormReturn } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import { useDispatch } from "react-redux";
import { updateField } from "@/redux/features/profileSlice";
import { AGGREGATOR_KEYS, useUpdateAggregator } from "@/hooks/useAggregator";
import { useUpdateUser } from "@/hooks/useAuth";
import { MasterProfileSchema } from "@/lib/validators/ProfileMasterSchema";
import { uploadToS3 } from "@/lib/utils/utils";
import type { AggregatorDocuments } from "@/types/api-response";
import { createDraft, editPatch, fileJob, type FileStage, type SaveState, type PickedFile } from "./profile-save";

export type FileKey = keyof AggregatorDocuments | "avatar";
type FileState = Partial<Record<FileKey, FileStage>>;
type RunFile = ReturnType<typeof fileJob>;
const initial: SaveState = { pending: false, failed: [], invalid: [], saved: false };

export function useProfileSaving(form: UseFormReturn<any>, userId?: string, aggregatorId?: string) {
  const dispatch = useDispatch();
  const cache = useQueryClient();
  const { mutateAsync: saveUser } = useUpdateUser();
  const { mutateAsync: saveAggregator } = useUpdateAggregator();
  const [state, setState] = useState(initial);
  const [files, setFiles] = useState<FileState>({});
  const owner = useRef("");
  const scope = userId && aggregatorId ? userId + "/" + aggregatorId : "";

  const session = useMemo(() => {
    const jobs = new Map<FileKey, RunFile>();
    const busy = new Set<FileKey>();
    const current = () => scope && owner.current === scope;
    async function userChange(patch: Parameters<typeof saveUser>[0]) {
      const updated = await saveUser(patch);
      if (updated?._id !== userId) throw new Error("Profile update failed");
      if (!current()) return;
      for (const key of ["username", "email", "contact", "photoUrl"] as const) {
        if (key in patch) dispatch(updateField({ key: key === "contact" ? "phone" : key, value: updated[key] ?? null }));
      }
      void cache.invalidateQueries({ queryKey: AGGREGATOR_KEYS.details(aggregatorId!) });
    }
    const draft = createDraft(async ({ target, field, value }) => {
      if (!userId || !aggregatorId) throw new Error("Missing profile");
      if (target === "user") await userChange({ id: userId, [field]: value });
      else {
        const result = await saveAggregator({ id: aggregatorId, [field]: value });
        if (result.updateAggregatorProfile?._id !== aggregatorId) throw new Error("Profile update failed");
      }
    }, next => { if (current()) setState(next); });

    async function run(key: FileKey) {
      const job = jobs.get(key);
      if (!job || busy.has(key) || !current()) return;
      busy.add(key);
      const report = (stage?: FileStage) => {
        if (current()) setFiles(prev => ({ ...prev, [key]: stage }));
      };
      try {
        await job(report);
        jobs.delete(key);
        report();
        if (current()) setState(prev => ({ ...prev, saved: true }));
      } catch {
        report("error");
      } finally {
        busy.delete(key);
      }
    }

    function changeFile(key: FileKey, file: PickedFile | null) {
      if (!userId || !aggregatorId || !current() || busy.has(key)) return;
      const folder = key === "avatar" ? "profile-photos" : "kyc";
      const path = folder + "/" + userId + "/" + Date.now() + "-" + key + "." + file?.name.split(".").pop();
      jobs.set(key, fileJob(file, asset => uploadToS3(asset, path), async url => {
        if (key === "avatar") await userChange({ id: userId, photoUrl: url });
        else {
          const result = await saveAggregator({ id: aggregatorId, documents: { [key]: url } });
          if (result.updateAggregatorProfile?._id !== aggregatorId) throw new Error("Document update failed");
        }
        if (current()) form.setValue(key === "avatar" ? key : "documents." + key, url ? { uri: url } : null);
      }));
      void run(key);
    }
    return { draft, changeFile, retryFile: run, retry: () => {
      draft.retry();
      for (const key of jobs.keys()) void run(key);
    } };
  }, [scope, userId, aggregatorId, cache, dispatch, form, saveUser, saveAggregator]);

  useEffect(() => {
    if (!scope) return;
    owner.current = scope;
    setState(initial);
    setFiles({});
    // React Hook Form also emits events on reset/refetch. Save only actual edits.
    const changes = form.watch((values, { name, type }) => {
      if (!name || type !== "change") return;
      const patch = editPatch(name, values);
      if (!patch) return;
      let valid = true;
      try {
        MasterProfileSchema.validateSyncAt(name, values);
        if (patch.target === "user" || name === "companyName") valid = !!patch.value;
        if (name === "email") valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patch.value || "");
      } catch { valid = false; }
      session.draft.change(patch, valid);
    });
    const keyboard = Keyboard.addListener("keyboardDidHide", session.draft.flush);
    const app = AppState.addEventListener("change", next => {
      if (next !== "active") session.draft.flush();
    });
    return () => {
      owner.current = "";
      changes.unsubscribe();
      keyboard.remove();
      app.remove();
      session.draft.flush();
    };
  }, [scope, session, form]);

  useFocusEffect(useCallback(() => () => session.draft.flush(), [session]));
  return { state, files, changeFile: session.changeFile, retryFile: session.retryFile, retry: session.retry, flush: session.draft.flush };
}

export type ProfileSaving = ReturnType<typeof useProfileSaving>;
