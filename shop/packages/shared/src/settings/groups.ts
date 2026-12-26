import * as z from 'zod';

import { SettingGroup } from '../values/staff-actions.ts';
import { CompanySettings } from './company.ts';
import { ErrorsSettings } from './errors.ts';
import { GoogleKeys, GoogleSettings } from './google.ts';
import { HoursSettings } from './hours.ts';
import { KeysKeys, KeysSettings } from './keys.ts';
import { MessagesSettings } from './messages.ts';
import { NewsletterKeys, NewsletterSettings } from './newsletter.ts';
import { OrderingSettings } from './ordering.ts';
import { PickupSettings } from './pickup.ts';
import { PointsSettings } from './points.ts';
import { PrintingSettings } from './printing.ts';
import { RestaurantSettings } from './restaurant.ts';
import { ReviewsSettings } from './reviews.ts';
import { RunningSettings } from './running.ts';
import { SearchKeys, SearchSettings } from './search.ts';
import { TelegramKeys, TelegramSettings } from './telegram.ts';
import { WelcomeSettings } from './welcome.ts';

export const Settings = {
    [SettingGroup.Company]: CompanySettings,
    [SettingGroup.Hours]: HoursSettings,
    [SettingGroup.Restaurant]: RestaurantSettings,
    [SettingGroup.Ordering]: OrderingSettings,
    [SettingGroup.Pickup]: PickupSettings,
    [SettingGroup.Points]: PointsSettings,
    [SettingGroup.Welcome]: WelcomeSettings,
    [SettingGroup.Reviews]: ReviewsSettings,
    [SettingGroup.Newsletter]: NewsletterSettings,
    [SettingGroup.Messages]: MessagesSettings,
    [SettingGroup.Telegram]: TelegramSettings,
    [SettingGroup.Printing]: PrintingSettings,
    [SettingGroup.Google]: GoogleSettings,
    [SettingGroup.Search]: SearchSettings,
    [SettingGroup.Errors]: ErrorsSettings,
    [SettingGroup.Keys]: KeysSettings,
    [SettingGroup.Running]: RunningSettings,
} as const satisfies Readonly<Record<SettingGroup, z.ZodObject>>;

export type Settings<Group extends SettingGroup = SettingGroup> = z.infer<
    (typeof Settings)[Group]
>;

const NoKeys = z.object({});

export const SettingKeys = {
    [SettingGroup.Company]: NoKeys,
    [SettingGroup.Hours]: NoKeys,
    [SettingGroup.Restaurant]: NoKeys,
    [SettingGroup.Ordering]: NoKeys,
    [SettingGroup.Pickup]: NoKeys,
    [SettingGroup.Points]: NoKeys,
    [SettingGroup.Welcome]: NoKeys,
    [SettingGroup.Reviews]: NoKeys,
    [SettingGroup.Newsletter]: NewsletterKeys,
    [SettingGroup.Messages]: NoKeys,
    [SettingGroup.Telegram]: TelegramKeys,
    [SettingGroup.Printing]: NoKeys,
    [SettingGroup.Google]: GoogleKeys,
    [SettingGroup.Search]: SearchKeys,
    [SettingGroup.Errors]: NoKeys,
    [SettingGroup.Keys]: KeysKeys,
    [SettingGroup.Running]: NoKeys,
} as const satisfies Readonly<
    Record<SettingGroup, z.ZodObject | z.ZodRecord>
>;

export type SettingKey<Group extends SettingGroup> = keyof z.infer<
    (typeof SettingKeys)[Group]
> &
    string;
