import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { createContext, useContext } from 'react';

import type { Facts } from './read-settings.ts';

export const KeyState = {
    Missing: 'missing',
    Set: 'set',
    Unreadable: 'unreadable',
} as const;

export type KeyState = (typeof KeyState)[keyof typeof KeyState];

export interface SettingsFormValues {
    content: Record<string, unknown>;
    keys: Record<string, string>;
}

export interface SettingsPlace {
    readonly facts: Facts;
    readonly group: SettingGroup;
    readonly keyStates: Readonly<Record<string, KeyState>>;
}

export const SettingsContext = createContext<SettingsPlace | null>(null);

export function useSettingsPlace(): SettingsPlace {
    const place = useContext(SettingsContext);
    if (place === null) {
        throw new Error('A field of the settings stands outside its form');
    }
    return place;
}

export function textKeyOf(group: SettingGroup, name: string): string {
    const text = name.replace(/\.\d+$/, '.item').replaceAll(/\.\d+\./g, '.');
    return `fields.${group}.${text}`;
}
