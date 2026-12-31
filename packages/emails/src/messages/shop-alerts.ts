import type { ShopDetails } from '@minomarkt/emails/define';
import { defineAlertMail } from '@minomarkt/emails/layout/alert-mail';
import {
    DashboardPage,
    inDashboard,
    onSite,
} from '@minomarkt/emails/lib/addresses';
import {
    messageFailedText,
    settingsOfService,
    setupText,
    type SetupValues,
    technicalText,
    type TechnicalValues,
    telegramText,
} from '@minomarkt/emails/lib/alert-texts';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { CHANNEL_NAMES, PAY_METHOD_NAMES } from '@minomarkt/emails/lib/names';
import { always, untilExpired } from '@minomarkt/emails/lib/useful';
import type { MailDish } from '@minomarkt/emails/lib/values';
import { momentText } from '@minomarkt/shared/format';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';

function toDish({ id }: MailDish, shop: ShopDetails) {
    return {
        href: inDashboard(DashboardPage.Dishes, shop, id),
        text: 'Gerecht bekijken',
    };
}

function toSettings(
    group: SettingGroup,
    shop: ShopDetails,
    text = 'Instellingen openen',
) {
    return { href: inDashboard(DashboardPage.Settings, shop, group), text };
}

export const shopStockLow = defineAlertMail({
    kind: MessageKind.ShopStockLow,
    label: 'Lage voorraad',
    values: ALERT_VALUES[AlertKind.StockLow],
    content: ({ dish, left }, shop) => ({
        button: toDish(dish, shop),
        dish,
        paragraphs: [`Er zijn nog ${left} stuks van ${dish.name}.`],
        title: `Bijna op: ${dish.name}`,
    }),
    isStillUseful: always,
});

export const shopStockOut = defineAlertMail({
    kind: MessageKind.ShopStockOut,
    label: 'Uitverkocht',
    values: ALERT_VALUES[AlertKind.StockOut],
    content: ({ dish }, shop) => ({
        button: toDish(dish, shop),
        dish,
        paragraphs: [
            `${dish.name} is uitverkocht.`,
            'Zet het product ook uit op Thuisbezorgd.',
        ],
        title: `Uitverkocht: ${dish.name}`,
    }),
    isStillUseful: always,
});

export const shopStockBelow = defineAlertMail({
    kind: MessageKind.ShopStockBelow,
    label: 'Nabestelling',
    values: ALERT_VALUES[AlertKind.StockBelow],
    content: ({ dish, number, short }, shop) => ({
        button: toDish(dish, shop),
        dish,
        facts: [
            { label: 'Bestelling', value: `#${number}` },
            { label: 'Te weinig', value: `${short}` },
        ],
        paragraphs: [
            `Van ${dish.name} zijn er ${short} te weinig voor bestelling #${number}. Bel de klant als het niet meer lukt.`,
        ],
        title: `Te weinig voorraad: ${dish.name}`,
    }),
    isStillUseful: always,
});

export const shopPaymentWayOn = defineAlertMail({
    kind: MessageKind.ShopPaymentWayOn,
    label: 'Betaalmethode ingeschakeld',
    values: ALERT_VALUES[AlertKind.PaymentWayOn],
    content: ({ way }, shop) => ({
        button: toSettings(
            SettingGroup.Ordering,
            shop,
            'Betaalmethoden bekijken',
        ),
        paragraphs: [
            `De betaalmethode ${PAY_METHOD_NAMES[way]} is zojuist ingeschakeld. Heb jij dit niet gedaan? Log dan in en zet hem uit.`,
        ],
        title: `Betaalmethode ingeschakeld: ${PAY_METHOD_NAMES[way]}`,
    }),
    isStillUseful: always,
});

export const shopMailboxConfirm = defineAlertMail({
    kind: MessageKind.ShopMailboxConfirm,
    label: 'Nieuw beheeradres bevestigen',
    values: ALERT_VALUES[AlertKind.MailboxConfirm],
    content: ({ address, expiresAt }, shop) => ({
        button: { href: onSite(address, shop), text: 'Bevestigen' },
        paragraphs: [
            `Dit adres is ingevuld voor meldingen van ${shop.name}. Bevestig het, dan komen de meldingen voortaan hier binnen.`,
        ],
        smallPrint: `Deze link werkt tot ${momentText(expiresAt)}. Heb je dit niet aangevraagd? Dan hoef je niets te doen.`,
        title: 'Bevestig het nieuwe adres voor meldingen',
    }),
    isStillUseful: untilExpired,
});

export const shopMailboxChanged = defineAlertMail({
    kind: MessageKind.ShopMailboxChanged,
    label: 'Beheeradres gewijzigd',
    values: ALERT_VALUES[AlertKind.MailboxChanged],
    content: ({ newEmail }, shop) => ({
        button: toSettings(SettingGroup.Messages, shop),
        paragraphs: [`Meldingen van de winkel gaan vanaf nu naar ${newEmail}.`],
        title: 'Adres voor meldingen gewijzigd',
    }),
    isStillUseful: always,
});

export const shopTelegram = defineAlertMail({
    kind: MessageKind.ShopTelegram,
    label: 'Telegram-bot of -groep veranderd',
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.BotRemoved],
        ALERT_VALUES[AlertKind.BotBlocked],
        ALERT_VALUES[AlertKind.BotPromoted],
        ALERT_VALUES[AlertKind.ChatRenumbered],
    ]),
    content: (values, shop) => ({
        ...telegramText(values),
        button: toSettings(SettingGroup.Telegram, shop),
    }),
    isStillUseful: always,
});

function setupPage(values: SetupValues, shop: ShopDetails): string {
    if (values.alert === AlertKind.OrderingStillOff) {
        return inDashboard(DashboardPage.Settings, shop, SettingGroup.Ordering);
    }
    return values.alert === AlertKind.KeysUnreadable
        ? inDashboard(
              DashboardPage.Settings,
              shop,
              settingsOfService(values.service),
          )
        : inDashboard(DashboardPage.Dishes, shop, values.dishId);
}

export const shopSetupProblem = defineAlertMail({
    kind: MessageKind.ShopSetupProblem,
    label: 'Gerecht, koppeling of bestellen niet goed ingesteld',
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.DishNoVat],
        ALERT_VALUES[AlertKind.PreorderNoLimit],
        ALERT_VALUES[AlertKind.PublishRefused],
        ALERT_VALUES[AlertKind.KeysUnreadable],
        ALERT_VALUES[AlertKind.OrderingStillOff],
    ]),
    content: (values, shop) => ({
        ...setupText(values),
        button: {
            href: setupPage(values, shop),
            text: 'Open in het dashboard',
        },
    }),
    isStillUseful: always,
});

function technicalPage(values: TechnicalValues, shop: ShopDetails): string {
    switch (values.alert) {
        case AlertKind.ChoiceStockWrong: {
            return inDashboard(DashboardPage.Dishes, shop, values.dishId);
        }
        case AlertKind.EraseFailed: {
            return inDashboard(DashboardPage.PersonalData, shop);
        }
        case AlertKind.FiguresDiffer: {
            return inDashboard(DashboardPage.Figures, shop);
        }
        case AlertKind.PaymentAvailability:
        case AlertKind.CardUnavailable:
        case AlertKind.GoogleFailed:
        case AlertKind.JobFailed:
        case AlertKind.MailLimitReached:
        case AlertKind.SearchRefreshRefused: {
            return inDashboard(DashboardPage.Status, shop);
        }
    }
}

export const shopTechnical = defineAlertMail({
    kind: MessageKind.ShopTechnical,
    label: 'Technisch probleem',
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.ChoiceStockWrong],
        ALERT_VALUES[AlertKind.SearchRefreshRefused],
        ALERT_VALUES[AlertKind.PaymentAvailability],
        ALERT_VALUES[AlertKind.CardUnavailable],
        ALERT_VALUES[AlertKind.GoogleFailed],
        ALERT_VALUES[AlertKind.FiguresDiffer],
        ALERT_VALUES[AlertKind.EraseFailed],
        ALERT_VALUES[AlertKind.JobFailed],
        ALERT_VALUES[AlertKind.MailLimitReached],
    ]),
    content: (values, shop) => ({
        ...technicalText(values),
        button: {
            href: technicalPage(values, shop),
            text: 'Open in het dashboard',
        },
    }),
    isStillUseful: always,
});

export const shopMessageFailed = defineAlertMail({
    kind: MessageKind.ShopMessageFailed,
    label: 'Bericht blijft mislukken',
    values: ALERT_VALUES[AlertKind.MessageFailed],
    content: (values, shop) => ({
        ...messageFailedText(values),
        button: {
            href: inDashboard(DashboardPage.Status, shop),
            text: 'Status bekijken',
        },
        facts: [
            { label: 'Manier', value: CHANNEL_NAMES[values.channel] },
            { label: 'Laatste poging', value: momentText(values.lastTriedAt) },
        ],
    }),
    isStillUseful: always,
});
