import {
    defineMessage,
    MessageGroup,
    type ShopDetails,
} from '@minomarkt/emails/define';
import { LinkAddress, pageOnSite } from '@minomarkt/emails/lib/addresses';
import {
    firstThatFits,
    nameBeside,
    shortenToFit,
    simpleLetters,
} from '@minomarkt/emails/lib/sms-text';
import { textIn } from '@minomarkt/emails/lib/text-in';
import {
    always,
    whileOrderIs,
    whilePickupStarts,
} from '@minomarkt/emails/lib/useful';
import { SmsValues } from '@minomarkt/emails/lib/values';
import { keptTogether } from '@minomarkt/shared/amounts';
import { dayWithoutYearText } from '@minomarkt/shared/format';
import { ClockTime } from '@minomarkt/shared/shapes/basics';
import { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import { LONGEST_NOTE } from '@minomarkt/shared/values/lengths';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LatePayment, OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import * as z from 'zod';

function greeted(name: string, text: string, locale: Locale): string {
    const t = textIn(locale, 'sms');
    const bare = t('greetingWithoutName');
    const shown = nameBeside(name, bare);
    const greetings = shown ? [t('greeting', { name: shown }), bare] : [bare];

    return firstThatFits([
        ...greetings.map((greeting) => `${greeting} ${text}`),
        text,
    ]);
}

function momentOf(pickup: ChosenTime | null, locale: Locale): string {
    const t = textIn(locale, 'sms');

    return pickup
        ? t('moment', {
              day: dayWithoutYearText(pickup.day, locale),
              time: pickup.start,
          })
        : t('noMoment');
}

export function noteOpening(
    number: string,
    shop: Pick<ShopDetails, 'name'>,
    locale: Locale,
): string {
    return textIn(locale, 'sms')('note', { number, shop: shop.name });
}

export const orderConfirmedSms = defineMessage({
    kind: MessageKind.OrderConfirmedSms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Bevestiging zonder e-mailadres',
    values: SmsValues.extend({
        address: LinkAddress,
        late: z.enum(LatePayment).nullable(),
        pickup: z.nullable(ChosenTime),
    }),
    text: ({ address, late, name, number, pickup }, shop, locale) => {
        const t = textIn(locale, 'sms');

        return late === LatePayment.Over
            ? simpleLetters(
                  t('late', {
                      number,
                      phone: keptTogether(shop.phone, locale),
                  }),
              )
            : greeted(
                  name,
                  t('confirmed', {
                      link: pageOnSite(address, shop, locale),
                      moment: momentOf(pickup, locale),
                      number,
                      shop: shop.name,
                  }),
                  locale,
              );
    },
    isStillUseful: whileOrderIs(...TO_BE_PICKED_UP),
});

export const orderDelayedSms = defineMessage({
    kind: MessageKind.OrderDelayedSms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Iets later klaar',
    values: SmsValues.extend({ start: ClockTime }),
    text: ({ name, number, start }, shop, locale) =>
        greeted(
            name,
            textIn(locale, 'sms')('delayed', {
                number,
                shop: shop.name,
                time: start,
            }),
            locale,
        ),
    isStillUseful: whilePickupStarts,
});

export const orderReadySms = defineMessage({
    kind: MessageKind.OrderReadySms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Klaar om op te halen',
    values: SmsValues,
    text: ({ name, number }, shop, locale) =>
        greeted(
            name,
            textIn(locale, 'sms')('ready', { number, shop: shop.name }),
            locale,
        ),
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
    text: ({ note, number }, shop, locale) => {
        const opening = noteOpening(number, shop, locale);
        const rest = textIn(locale, 'sms')('noteRest', {
            phone: keptTogether(shop.phone, locale),
        });

        return shortenToFit(note, (text, isShortened) =>
            isShortened ? `${opening} ${text}${rest}` : `${opening} ${text}`,
        );
    },
    isStillUseful: always,
});

export const orderCancelledSms = defineMessage({
    kind: MessageKind.OrderCancelledSms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Geannuleerd, zonder e-mailadres',
    values: SmsValues.extend({ unpaid: z.boolean() }),
    text: ({ name, number, unpaid }, shop, locale) => {
        const t = textIn(locale, 'sms');

        return unpaid
            ? simpleLetters(t('unpaid', { number }))
            : greeted(
                  name,
                  t('cancelled', {
                      number,
                      phone: keptTogether(shop.phone, locale),
                      shop: shop.name,
                  }),
                  locale,
              );
    },
    isStillUseful: whileOrderIs(
        OrderState.PaymentExpired,
        OrderState.Cancelled,
    ),
});
