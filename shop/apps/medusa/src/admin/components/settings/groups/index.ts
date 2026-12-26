import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { ComponentType } from 'react';

import { CompanyGroup } from './company.tsx';
import { HoursGroup } from './hours.tsx';
import { KeysGroup } from './keys.tsx';
import { PickupGroup } from './pickup.tsx';
import { RestaurantGroup } from './restaurant.tsx';

export const GROUP_PAGES: Readonly<
    Partial<Record<SettingGroup, ComponentType>>
> = {
    [SettingGroup.Company]: CompanyGroup,
    [SettingGroup.Hours]: HoursGroup,
    [SettingGroup.Keys]: KeysGroup,
    [SettingGroup.Pickup]: PickupGroup,
    [SettingGroup.Restaurant]: RestaurantGroup,
};
