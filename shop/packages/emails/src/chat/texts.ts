import { tz } from '@date-fns/tz';
import { format, parseISO } from 'date-fns';
import { nl } from 'date-fns/locale';

import {
    dayOf,
    momentOf,
    SHOP_TIME_ZONE,
    timeOf,
} from '@minomarkt/shared/dates';
import type { Day, Moment } from '@minomarkt/shared/shapes/basics';
import { OrderState } from '@minomarkt/shared/values/order';

export {
    amountText,
    dayText,
    pickupText,
    shortPickupText,
} from '../lib/dutch.ts';

const SHORT_DAY = 'd MMM yyyy';
const inDutch = { in: tz(SHOP_TIME_ZONE), locale: nl };

export const Sign = {
    Add: '➕',
    Bot: '🤖',
    Busy: '⏰',
    Calendar: '📅',
    Cancelled: '✖️',
    Cart: '🛒',
    Close: '✖️',
    Copy: '📋',
    Coupon: '🏷️',
    Customer: '👤',
    Delay: '⏱️',
    Deposit: '♻️',
    Empty: '📭',
    Evening: '🌙',
    Form: '📝',
    Help: '❔',
    Home: '🏠',
    Link: '🔗',
    Locked: '🔒',
    Log: '📜',
    Money: '💶',
    More: '⋯',
    Morning: '🌅',
    NotPickedUp: '🚫',
    Note: '💬',
    Notes: '🗒️',
    Off: '⚪',
    On: '🟢',
    Open: '⏳',
    People: '👥',
    Phone: '📞',
    PickedUp: '✅',
    Points: '⭐',
    Preorder: '⏳',
    Preparing: '👨‍🍳',
    Printer: '🖨️',
    Ready: '🛍️',
    Received: '📥',
    Refresh: '🔄',
    Review: '🌟',
    Search: '🔎',
    Settings: '⚙️',
    Stats: '📊',
    Success: '✅',
    Sweep: '🧹',
    Time: '🕐',
    Today: '📋',
    Warning: '⚠️',
} as const;

export type Sign = (typeof Sign)[keyof typeof Sign];

export const STATE_SIGNS = {
    [OrderState.WaitingForPayment]: Sign.Open,
    [OrderState.PaymentExpired]: Sign.Cancelled,
    [OrderState.Received]: Sign.Received,
    [OrderState.Preparing]: Sign.Preparing,
    [OrderState.Ready]: Sign.Ready,
    [OrderState.PickedUp]: Sign.PickedUp,
    [OrderState.NotPickedUp]: Sign.NotPickedUp,
    [OrderState.CancelRequested]: Sign.Warning,
    [OrderState.Cancelled]: Sign.Cancelled,
} as const satisfies Readonly<Record<OrderState, Sign>>;

export const Notice = {
    Cancelled: 'Je hebt deze actie geannuleerd.',
    ButtonUnknown: 'Ik kan deze opdracht of knop niet verwerken.',
    Failed: 'Er ging iets mis tijdens deze actie. Controleer de huidige status via /menu voordat je het opnieuw probeert.',
    FileInOwnChat: 'Het bestand staat in je privéchat met de Mino-bot.',
    FileSent: 'Bestand verstuurd.',
    FormInOwnChat:
        'Ik heb je een bericht gestuurd in je privéchat met de Mino-bot.',
    FormOutdated: 'Dit formulier is vernieuwd. Begin opnieuw.',
    NotAllowed:
        'Je hebt geen rechten voor deze actie. Vraag de eigenaar om hulp als je deze actie nodig hebt.',
    OpenOwnChat:
        'Open je privéchat met de Mino-bot, tik op Start en probeer opnieuw.',
    PersonalDataGone: 'De gegevens in dit bericht zijn gewist.',
    ScreenFailed:
        'Dit overzicht kon niet worden geladen. Open het menu en probeer het opnieuw.',
    TooLate: 'Deze knop is te laat verwerkt. Open het menu opnieuw.',
    TooMany:
        'Er kwamen te veel opdrachten kort na elkaar binnen. Wacht even en probeer het opnieuw.',
} as const;

export type Notice = (typeof Notice)[keyof typeof Notice];

export const ButtonText = {
    Back: '‹ Terug',
    Close: 'Sluiten',
    CopyId: 'Kopieer ID',
    Home: 'Hoofdmenu',
    OpenDashboard: 'Open in het dashboard',
    Refresh: 'Vernieuwen',
} as const;

export type ButtonText = (typeof ButtonText)[keyof typeof ButtonText];

export const StrangerText = {
    Number: 'Jouw Telegram-ID: ',
    Title: 'Toegang tot de Mino-bot',
    WhatToDo:
        'Werk je bij Mino? Kopieer je ID en stuur het naar de eigenaar. Die kan je toegang geven tot het teammenu.',
} as const;

export function shortDayText(day: Day): string {
    return format(momentOf(day, '12:00'), SHORT_DAY, inDutch).replace('.', '');
}

export function shortMomentText(moment: Moment): string {
    const date = parseISO(moment);
    return `${shortDayText(dayOf(date))} ${timeOf(date)}`;
}
