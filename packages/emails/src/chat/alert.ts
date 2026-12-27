import { MessagesSettings } from '@minomarkt/shared/settings/messages';
import {
    type AlertKind,
    ChatTopic,
} from '@minomarkt/shared/values/message-kinds';
import type { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import type * as z from 'zod';

import {
    ChatAudience,
    type ChatButton,
    type ChatMessage,
    defineChatMessage,
    type PresentState,
    type ShopDetails,
} from '../define.ts';
import { DashboardPage, inDashboard } from '../lib/addresses.ts';
import { ALERT_VALUES, type AlertValues } from '../lib/alerts.ts';
import { always } from '../lib/useful.ts';
import { ButtonKind, ScreenCode, writeButton } from './buttons.ts';
import { bold, type Line, writeHtml } from './markup.ts';
import { ButtonText, Sign } from './texts.ts';

type AlertSchemas = {
    readonly [Kind in AlertKind]: z.ZodType<AlertValues<Kind>>;
};

const SCHEMAS: AlertSchemas = ALERT_VALUES;

const STARTS_ON = MessagesSettings.parse({}).chatAlerts;

const LinkText = {
    Customer: 'Bekijk klant',
    MoveOrder: 'Afhaaltijd verzetten…',
    Order: 'Bekijk bestelling',
    Request: 'Bekijk inzending',
    Reviews: 'Te controleren in het dashboard',
    Settings: 'Open instellingen',
    Stock: 'Open voorraad',
} as const;

type Link = (shop: ShopDetails) => ChatButton;

export interface Told {
    readonly links: readonly Link[];
    readonly paragraphs: readonly Line[];
    readonly sign?: Sign;
    readonly title: string;
}

interface Alert<Kind extends AlertKind> {
    readonly audience?: ChatAudience;
    readonly isPersonal?: boolean;
    readonly isSilent?: boolean;
    readonly isStillUseful?: (
        values: AlertValues<Kind>,
        present: PresentState,
    ) => boolean;
    readonly label: string;
    readonly tell: (values: AlertValues<Kind>) => Told;
    readonly topic?: ChatTopic;
}

function toScreen(text: string, code: ScreenCode, subject = ''): Link {
    return () => ({
        data: writeButton({ code, kind: ButtonKind.Screen, subject }),
        text,
    });
}

function inBrowser(text: string, page: DashboardPage, part?: string): Link {
    return (shop) => ({ text, url: inDashboard(page, shop, part) });
}

export function asLinks(buttons: readonly ChatButton[]): Link[] {
    return buttons.map((button) => () => button);
}

export function toOrder(number: string): Link {
    return toScreen(LinkText.Order, ScreenCode.Order, number);
}

export function toOtherTimes(number: string): Link {
    return toScreen(LinkText.MoveOrder, ScreenCode.FreeTimes, number);
}

export function toStock(): Link {
    return toScreen(LinkText.Stock, ScreenCode.Stock);
}

export function toCustomer(customerId: string | null): Link {
    return customerId === null
        ? inBrowser(LinkText.Customer, DashboardPage.PersonalData)
        : toScreen(LinkText.Customer, ScreenCode.Customer, customerId);
}

export function toRequest(id: string): Link {
    return toScreen(LinkText.Request, ScreenCode.Request, id);
}

export function toReviews(): Link {
    return inBrowser(LinkText.Reviews, DashboardPage.Reviews);
}

export function toSettings(
    group: SettingGroup,
    text: string = LinkText.Settings,
): Link {
    return inBrowser(text, DashboardPage.Settings, group);
}

export function toPage(page: DashboardPage, part?: string): Link {
    return inBrowser(ButtonText.OpenDashboard, page, part);
}

export function defineAlert<const Kind extends AlertKind>(
    kind: Kind,
    {
        audience = ChatAudience.Everyone,
        isPersonal = false,
        isSilent = false,
        isStillUseful = always,
        label,
        tell,
        topic = ChatTopic.Alerts,
    }: Alert<Kind>,
): ChatMessage {
    return defineChatMessage<z.ZodType<AlertValues<Kind>>>({
        audience,
        buttons: (values, shop) =>
            tell(values).links.map((link) => [link(shop)]),
        isProtected: isPersonal,
        isSilent,
        isStillUseful,
        kind,
        label,
        startsOn: STARTS_ON[kind],
        text: (values) => {
            const { paragraphs, sign = Sign.Warning, title } = tell(values);
            return writeHtml([
                { lines: [[`${sign} `, bold(title)]] },
                { lines: paragraphs },
            ]);
        },
        topic,
        values: SCHEMAS[kind],
    });
}
