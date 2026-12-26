import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { ComponentType } from 'react';

export const GROUP_PAGES: Readonly<
    Partial<Record<SettingGroup, ComponentType>>
> = {};
