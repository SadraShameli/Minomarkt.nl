import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { LinkAddress, onSite } from '@minomarkt/emails/lib/addresses';
import { shortPickupText } from '@minomarkt/emails/lib/dutch';
import {
    greeting,
    noteText,
    simpleLetters,
} from '@minomarkt/emails/lib/sms-text';
import {
    always,
    whileOrderIs,
    whilePickupStarts,
} from '@minomarkt/emails/lib/useful';
import { SmsValues } from '@minomarkt/emails/lib/values';
import { ClockTime, LONGEST_NOTE } from '@minomarkt/shared/shapes/basics';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LatePayment, OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import * as z from 'zod';

export const orderConfirmedSms = defineMessage({
    kind: MessageKind.OrderConfirmedSms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Bevestiging zonder e-mailadres',
    values: SmsValues.extend({
        address: LinkAddress,
        late: z.enum(LatePayment).nullable(),
        pickup: ChosenTime.nullable(),
    }),
    text: ({ address, late, name, number, pickup }, shop) =>
        late === LatePayment.Over
            ? `Je betaling voor bestelling ${number} is binnen, maar je afhaalmoment was al voorbij. Bel ons op ${shop.phone}.`
            : `${greeting(name)} Bestelling ${number} bij ${simpleLetters(shop.name)} is ontvangen. Afhalen: ${pickup ? shortPickupText(pickup) : 'nog niet ingepland'}. Bekijk je bestelling: ${onSite(address, shop)}`,
    isStillUseful: whileOrderIs(...TO_BE_PICKED_UP),
});

export const orderDelayedSms = defineMessage({
    kind: MessageKind.OrderDelayedSms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Iets later klaar',
    values: SmsValues.extend({ start: ClockTime }),
    text: ({ name, number, start }, shop) =>
        `${greeting(name)} Je bestelling ${number} bij ${simpleLetters(shop.name)} is iets later klaar. Nieuwe afhaaltijd: ${start}. Sorry voor het wachten!`,
    isStillUseful: whilePickupStarts,
});

export const orderReadySms = defineMessage({
    kind: MessageKind.OrderReadySms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Klaar om op te halen',
    values: SmsValues,
    text: ({ name, number }, shop) =>
        `${greeting(name)} Je bestelling ${number} bij ${simpleLetters(shop.name)} staat klaar om opgehaald te worden.`,
    isStillUseful: whileOrderIs(OrderState.Ready),
});

export const orderNoteSms = defineMessage({
    kind: MessageKind.OrderNoteSms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Notitie, zonder e-mailadres',
    values: z.object({
        note: z.string().min(1).max(LONGEST_NOTE),
        number: z.string(),
    }),
    text: ({ note, number }, shop) => noteText(note, number, shop),
    isStillUseful: always,
});

export const orderCancelledSms = defineMessage({
    kind: MessageKind.OrderCancelledSms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Geannuleerd, zonder e-mailadres',
    values: SmsValues.extend({ unpaid: z.boolean() }),
    text: ({ name, number, unpaid }, shop) =>
        unpaid
            ? `Bestelling ${number} is geannuleerd, want de betaling is niet gelukt. Er is niets afgeschreven.`
            : `${greeting(name)} Bestelling ${number} bij ${simpleLetters(shop.name)} is geannuleerd. Vragen? Bel ${shop.phone}.`,
    isStillUseful: whileOrderIs(
        OrderState.PaymentExpired,
        OrderState.Cancelled,
    ),
});
