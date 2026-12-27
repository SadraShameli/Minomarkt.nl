import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { ComponentType } from 'react';

import { CompanyGroup } from './company.tsx';
import { GoogleGroup } from './google.tsx';
import { HoursGroup } from './hours.tsx';
import { KeysGroup } from './keys.tsx';
import { MessagesGroup } from './messages.tsx';
import { NewsletterGroup } from './newsletter.tsx';
import { OrderingGroup } from './ordering.tsx';
import { PointsGroup } from './points.tsx';
import { RestaurantGroup } from './restaurant.tsx';
import {
    PickupGroup,
    ReviewsGroup,
    RunningGroup,
    SearchGroup,
    WelcomeGroup,
} from './small.tsx';
import { TelegramGroup } from './telegram.tsx';

export const GROUP_PAGES: Readonly<
    Partial<Record<SettingGroup, ComponentType>>
> = {
    [SettingGroup.Company]: CompanyGroup,
    [SettingGroup.Google]: GoogleGroup,
    [SettingGroup.Hours]: HoursGroup,
    [SettingGroup.Keys]: KeysGroup,
    [SettingGroup.Messages]: MessagesGroup,
    [SettingGroup.Newsletter]: NewsletterGroup,
    [SettingGroup.Ordering]: OrderingGroup,
    [SettingGroup.Pickup]: PickupGroup,
    [SettingGroup.Points]: PointsGroup,
    [SettingGroup.Restaurant]: RestaurantGroup,
    [SettingGroup.Reviews]: ReviewsGroup,
    [SettingGroup.Running]: RunningGroup,
    [SettingGroup.Search]: SearchGroup,
    [SettingGroup.Telegram]: TelegramGroup,
    [SettingGroup.Welcome]: WelcomeGroup,
};
