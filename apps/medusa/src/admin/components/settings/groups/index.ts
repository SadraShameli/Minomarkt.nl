import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type { ComponentType } from 'react';

import { CompanyGroup } from './company';
import { GoogleGroup } from './google';
import { HoursGroup } from './hours';
import { KeysGroup } from './keys';
import { MessagesGroup } from './messages';
import { NewsletterGroup } from './newsletter';
import { OrderingGroup } from './ordering';
import { PointsGroup } from './points';
import { RestaurantGroup } from './restaurant';
import {
    PickupGroup,
    ReviewsGroup,
    RunningGroup,
    SearchGroup,
    WelcomeGroup,
} from './small';
import { TelegramGroup } from './telegram';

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
