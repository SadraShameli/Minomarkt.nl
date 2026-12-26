import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { ComponentType } from 'react';

import { CompanyGroup } from './company.tsx';

export const GROUP_PAGES: Readonly<
    Partial<Record<SettingGroup, ComponentType>>
> = {
    [SettingGroup.Company]: CompanyGroup,
};
