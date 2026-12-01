import { create } from "zustand";
import type { UserSettings } from "@/types";
import { db } from "@/db/database";

export const DEFAULT_SETTINGS: UserSettings = {
  theme: "system",
  aiProvider: "mock",
  aiApiKey: "",
  aiBaseUrl: "",
  aiModel: "deepseek-v4-pro",
  language: "zh",
  fontSize: "medium",
};

interface SettingsState {
  settings: UserSettings;
  loaded: boolean;
  saving: boolean;
  error: string | null;
  load: () => Promise<void>;
  update: (partial: Partial<UserSettings>) => Promise<boolean>;
  reset: () => Promise<boolean>;
  flush: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => {
  let queue = Promise.resolve();
  let revision = 0;
  let hasRead = false;
  let confirmed = { ...DEFAULT_SETTINGS };
  const enqueue = <T,>(work: () => Promise<T>): Promise<T> => {
    const result = queue.then(work);
    queue = result.then(() => undefined, () => undefined);
    return result;
  };
  return {
    settings: { ...DEFAULT_SETTINGS }, loaded: false, saving: false, error: null,
    flush: () => queue,
    load: () => {
      const version = revision;
      return enqueue(async () => {
        try {
          const stored = await db.settings.get("user-settings");
          confirmed = { ...DEFAULT_SETTINGS, ...stored };
          hasRead = true;
          if (version === revision) set({ settings: confirmed, loaded: true, error: null });
        } catch {
          if (version === revision) set({ loaded: true, error: "设置读取失败，当前配置未被替换。请恢复本地存储后重新打开设置。" });
        }
      });
    },
    update: (partial) => {
      const version = ++revision;
      const baseKnown = hasRead;
      const draft = { ...get().settings, ...partial };
      set({ settings: draft, saving: true, error: null });
      return enqueue(async () => {
        try {
          const saved = baseKnown ? draft : { ...DEFAULT_SETTINGS, ...await db.settings.get("user-settings"), ...partial };
          await db.settings.put({ ...saved, id: "user-settings" });
          confirmed = saved;
          hasRead = true;
          if (version === revision) set({ settings: confirmed, saving: false, loaded: true, error: null });
          return true;
        } catch {
          if (version === revision) set({ settings: confirmed, saving: false, error: "设置未保存，已恢复上次成功保存的值。请重试修改。" });
          return false;
        }
      });
    },
    reset: () => get().update({ ...DEFAULT_SETTINGS }),
  };
});
