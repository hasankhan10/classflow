"use client";

import * as React from "react";
import {
  getDefaultInstituteConfig,
  getTerminology,
  MODE_METADATA,
  type InstituteConfig,
  type InstituteMode,
  type ModuleFlags,
  type Terminology,
  type UserRole,
} from "@/lib/config";
import { getBrandCssVars, isValidHexColor } from "@/lib/utils";

const STORAGE_KEY = "classflow:institute-config:v1";
const ROLE_STORAGE_KEY = "classflow:preview-role:v1";

interface StoreSnapshot {
  config: InstituteConfig;
  role: UserRole;
}

const listeners = new Set<() => void>();
let cachedSnapshot: StoreSnapshot | null = null;
const SERVER_DEFAULT: StoreSnapshot = {
  config: getDefaultInstituteConfig(),
  role: "admin",
};

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function readClientSnapshot(): StoreSnapshot {
  if (cachedSnapshot) return cachedSnapshot;
  const base = getDefaultInstituteConfig();
  let nextConfig: InstituteConfig = base;
  let nextRole: UserRole = "admin";

  try {
    const savedConfig = localStorage.getItem(STORAGE_KEY);
    if (savedConfig) {
      const parsed = JSON.parse(savedConfig) as Partial<InstituteConfig>;
      if (parsed && typeof parsed === "object") {
        nextConfig = {
          ...base,
          ...parsed,
          flags: {
            ...base.flags,
            ...(parsed.flags ?? {}),
          },
        };
      }
    }
    const savedRole = localStorage.getItem(ROLE_STORAGE_KEY) as UserRole | null;
    if (
      savedRole === "admin" ||
      savedRole === "teacher" ||
      savedRole === "clerk" ||
      savedRole === "parent"
    ) {
      nextRole = savedRole;
    }
  } catch {
    // Ignore storage errors (private mode, etc.)
  }

  cachedSnapshot = { config: nextConfig, role: nextRole };
  return cachedSnapshot;
}

function updateSnapshot(updater: (prev: StoreSnapshot) => StoreSnapshot) {
  const prev = readClientSnapshot();
  const next = updater(prev);
  cachedSnapshot = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next.config));
    localStorage.setItem(ROLE_STORAGE_KEY, next.role);
  } catch {
    // Ignore storage errors
  }
  notifyListeners();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function makeShortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

interface InstituteContextValue {
  config: InstituteConfig;
  terminology: Terminology;
  role: UserRole;
  setMode: (mode: InstituteMode, applyPreset?: boolean) => void;
  setBrandColor: (hex: string) => void;
  setInstituteName: (name: string) => void;
  setTagline: (tagline: string) => void;
  toggleFlag: (flag: keyof ModuleFlags, value?: boolean) => void;
  setRole: (role: UserRole) => void;
  resetConfig: () => void;
}

const InstituteContext = React.createContext<InstituteContextValue | null>(null);

export function InstituteProvider({ children }: { children: React.ReactNode }) {
  const [snapshot, setSnapshot] = React.useState<StoreSnapshot>(SERVER_DEFAULT);

  React.useEffect(() => {
    const id = setTimeout(() => setSnapshot(readClientSnapshot()), 0);
    const unsub = subscribe(() => setSnapshot(readClientSnapshot()));
    return () => {
      clearTimeout(id);
      unsub();
    };
  }, []);

  const { config, role } = snapshot;

  // Apply dynamic white-label brand accent CSS variables onto :root
  React.useEffect(() => {
    const vars = getBrandCssVars(config.brandColor);
    const root = document.documentElement;
    Object.entries(vars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });
  }, [config.brandColor]);

  const setMode = React.useCallback((mode: InstituteMode, applyPreset = true) => {
    const preset = MODE_METADATA[mode];
    updateSnapshot((prev) => {
      const shouldUpdateDefaultName =
        prev.config.name === MODE_METADATA[prev.config.mode].defaultName;
      const shouldUpdateDefaultTagline =
        prev.config.tagline === MODE_METADATA[prev.config.mode].defaultTagline;
      const nextName =
        applyPreset && shouldUpdateDefaultName
          ? preset.defaultName
          : prev.config.name;
      return {
        ...prev,
        config: {
          ...prev.config,
          mode,
          name: nextName,
          shortName: makeShortName(nextName),
          tagline:
            applyPreset && shouldUpdateDefaultTagline
              ? preset.defaultTagline
              : prev.config.tagline,
          flags: applyPreset ? { ...preset.defaultFlags } : prev.config.flags,
        },
      };
    });
  }, []);

  const setBrandColor = React.useCallback((hex: string) => {
    if (!isValidHexColor(hex)) return;
    updateSnapshot((prev) => ({
      ...prev,
      config: { ...prev.config, brandColor: hex.toUpperCase() },
    }));
  }, []);

  const setInstituteName = React.useCallback((name: string) => {
    updateSnapshot((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        name,
        shortName: makeShortName(name),
      },
    }));
  }, []);

  const setTagline = React.useCallback((tagline: string) => {
    updateSnapshot((prev) => ({
      ...prev,
      config: { ...prev.config, tagline },
    }));
  }, []);

  const toggleFlag = React.useCallback(
    (flag: keyof ModuleFlags, value?: boolean) => {
      updateSnapshot((prev) => ({
        ...prev,
        config: {
          ...prev.config,
          flags: {
            ...prev.config.flags,
            [flag]:
              typeof value === "boolean" ? value : !prev.config.flags[flag],
          },
        },
      }));
    },
    []
  );

  const setRole = React.useCallback((nextRole: UserRole) => {
    updateSnapshot((prev) => ({ ...prev, role: nextRole }));
  }, []);

  const resetConfig = React.useCallback(() => {
    cachedSnapshot = {
      config: getDefaultInstituteConfig(),
      role: "admin",
    };
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(ROLE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    notifyListeners();
  }, []);

  const terminology = React.useMemo(
    () => getTerminology(config.mode),
    [config.mode]
  );

  const value = React.useMemo<InstituteContextValue>(
    () => ({
      config,
      terminology,
      role,
      setMode,
      setBrandColor,
      setInstituteName,
      setTagline,
      toggleFlag,
      setRole,
      resetConfig,
    }),
    [
      config,
      terminology,
      role,
      setMode,
      setBrandColor,
      setInstituteName,
      setTagline,
      toggleFlag,
      setRole,
      resetConfig,
    ]
  );

  return (
    <InstituteContext.Provider value={value}>
      {children}
    </InstituteContext.Provider>
  );
}

export function useInstituteConfig(): InstituteContextValue {
  const ctx = React.useContext(InstituteContext);
  if (!ctx) {
    throw new Error(
      "useInstituteConfig must be used inside <InstituteProvider>."
    );
  }
  return ctx;
}
