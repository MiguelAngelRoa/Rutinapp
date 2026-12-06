'use client';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type WeightUnit = 'kg' | 'lb';

export type AppSettings = {
  weightUnit: WeightUnit;
  backgroundPip: boolean;
};

type SettingsContextValue = {
  settings: AppSettings;
  setWeightUnit: (unit: WeightUnit) => void;
  setBackgroundPip: (enabled: boolean) => void;
};

const STORAGE_KEY = 'rutinapp:settings:v1';

const DEFAULT_SETTINGS: AppSettings = {
  weightUnit: 'kg',
  backgroundPip: true,
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

function parseSettings(value: string | null): AppSettings {
  if (value == null) return DEFAULT_SETTINGS;
  try {
    const parsed = JSON.parse(value) as Partial<AppSettings>;
    return {
      weightUnit: parsed.weightUnit === 'lb' ? 'lb' : 'kg',
      backgroundPip: typeof parsed.backgroundPip === 'boolean' ? parsed.backgroundPip : true,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        if (active) setSettings(parseSettings(value));
      })
      .catch(() => {
        // Best-effort: keep defaults.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings)).catch(() => {
      // Best-effort: the choice just won't persist.
    });
  }, [settings]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      setWeightUnit: (weightUnit) => setSettings((current) => ({ ...current, weightUnit })),
      setBackgroundPip: (backgroundPip) => setSettings((current) => ({ ...current, backgroundPip })),
    }),
    [settings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}