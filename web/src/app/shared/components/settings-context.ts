import { InjectionToken } from '@angular/core';

export interface SettingsContext {
  registerActions: (actions: SettingsAction[]) => void;
  unregisterActions: () => void;
}

export interface SettingsAction {
  id: string;
  label: string;
  icon?: string;
  handler: () => void;
}

export const SETTINGS_CONTEXT = new InjectionToken<SettingsContext>('SETTINGS_CONTEXT');
