import {
    defineMessage,
    MessageGroup,
    type ShopDetails,
} from '@minomarkt/emails/define';
import {
    Facts,
    Greeting,
    OrderAgain,
    OrderHelp,
    Paragraph,
    Quote,
} from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { defineOrderMail } from '@minomarkt/emails/layout/order-mail';
import { pickupTextWithoutYear } from '@minomarkt/emails/lib/dutch';
import { orderNumber } from '@minomarkt/emails/lib/order-number';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { textIn } from '@minomarkt/emails/lib/text-in';
import {
    always,
    beforePickup,
    whileOrderIs,
} from '@minomarkt/emails/lib/useful';
import {
    type CustomerOrder,
    OrderValues,
    PersonValues,
} from '@minomarkt/emails/lib/values';
import { keptTogether } from '@minomarkt/shared/amounts';
import { dateText, momentText } from '@minomarkt/shared/format';
import { Moment } from '@minomarkt/shared/shapes/basics';
import { LONGEST_NOTE } from '@minomarkt/shared/values/lengths';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LatePayment, OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import * as z from 'zod';

function subjectOf(
    { late, number, pickup }: CustomerOrder,
    locale: Locale,
): string {
    const t = textIn(locale, 'orders');

    return late === LatePayment.Over
        ? t('confirmed.late', { number: orderNumber(number, locale) })
        : t('confirmed.subject', {
              moment: pickup
                  ? pickupTextWithoutYear(pickup, locale)
                  : t('confirmed.noMoment'),
              number: orderNumber(number, locale),
          });
}

function textOf(
    { late }: CustomerOrder,
    { name, phone }: ShopDetails,
    locale: Locale,
): string {
    const t = textIn(locale, 'orders');

    return late === LatePayment.Over
        ? t('confirmed.lateText', { phone: keptTogether(phone, locale) })
        : t('confirmed.text', { shop: name });
}

function reminderSubject(
    { number, pickup }: CustomerOrder,
    locale: Locale,
): string {
    const t = textIn(locale, 'orders');

    return pickup
        ? t('reminder.subject', {
              number: orderNumber(number, locale),
              time: `${pickup.start}–${pickup.end}`,
          })
        : t('reminder.subjectWithoutTime', {
              number: orderNumber(number, locale),
          });
}

export const orderConfirmed = defineOrderMail({
    kind: MessageKind.OrderConfirmed,
    label: 'Afhaalbevestiging',
    values: OrderValues,
    subject: ({ order }, shop, locale) =>
        withShopName(subjectOf(order, locale), shop),
    content: ({ order }, shop, locale) => ({
        order,
        text: textOf(order, shop, locale),
        title: textIn(locale, 'orders')('thanks'),
    }),
    isStillUseful: whileOrderIs(...TO_BE_PICKED_UP),
});

export const orderReceivedShort = defineOrderMail({
    kind: MessageKind.OrderReceivedShort,
    label: 'Bestelling ontvangen',
    values: OrderValues,
    subject: (_, shop, locale) =>
        textIn(locale, 'orders')('received.subject', { shop: shop.name }),
    content: ({ order }, shop, locale) => {
        const t = textIn(locale, 'orders');

        return {
            closing: <OrderHelp locale={locale} shop={shop} />,
            order,
            text: t('received.text', {
                number: orderNumber(order.number, locale),
            }),
            title: t('thanks'),
        };
    },
    isStillUseful: whileOrderIs(...TO_BE_PICKED_UP),
});

export const orderDetails = defineOrderMail({
    kind: MessageKind.OrderDetails,
    label: 'Bestelgegevens',
    values: OrderValues,
    subject: ({ order }, shop, locale) =>
        textIn(locale, 'orders')('details.subject', {
            number: orderNumber(order.number, locale),
            shop: shop.name,
        }),
    content: ({ order }, shop, locale) => {
        const t = textIn(locale, 'orders');

        return {
            closing: <OrderHelp locale={locale} shop={shop} />,
            order,
            text: t('details.text', {
                date: dateText(order.placedAt, locale),
            }),
            title: t('details.title', {
                number: orderNumber(order.number, locale),
            }),
        };
    },
    isStillUseful: always,
});

export const orderNote = defineOrderMail({
    kind: MessageKind.OrderNote,
    label: 'Notitie bij bestelling',
    values: OrderValues.extend({
        note: z.string().min(1).max(LONGEST_NOTE),
    }),
    subject: (_, shop, locale) =>
        textIn(locale, 'orders')('note.subject', { shop: shop.name }),
    content: ({ note, order }, shop, locale) => {
        const t = textIn(locale, 'orders');

        return {
            children: <Quote>{note}</Quote>,
            closing: <OrderHelp locale={locale} shop={shop} />,
            order,
            text: t('note.text'),
            title: t('note.title'),
        };
    },
    isStillUseful: always,
});

export const orderReminder = defineOrderMail({
    kind: MessageKind.OrderReminder,
    label: 'Afhaalherinnering',
    values: OrderValues,
    subject: ({ order }, shop, locale) =>
        withShopName(reminderSubject(order, locale), shop),
    content: ({ order }, _, locale) => {
        const t = textIn(locale, 'orders');

        return {
            order,
            showsContact: false,
            text: t('reminder.text'),
            title: t('reminder.title'),
        };
    },
    isStillUseful: beforePickup,
});

export const orderReady = defineOrderMail({
    kind: MessageKind.OrderReady,
    label: 'Klaar om op te halen',
    values: OrderValues,
    subject: ({ order }, shop, locale) =>
        withShopName(
            textIn(locale, 'orders')('ready.subject', {
                number: orderNumber(order.number, locale),
            }),
            shop,
        ),
    content: ({ order }, shop, locale) => {
        const t = textIn(locale, 'orders');

        return {
            children: (
                <OrderAgain
                    address={order.againAddress}
                    locale={locale}
                    shop={shop}
                />
            ),
            order,
            text: t('ready.text'),
            title: t('ready.title'),
        };
    },
    isStillUseful: whileOrderIs(OrderState.Ready),
});

export const orderFinished = defineOrderMail({
    kind: MessageKind.OrderFinished,
    label: 'Bestelling afgerond',
    values: OrderValues,
    subject: ({ order }, shop, locale) =>
        withShopName(
            textIn(locale, 'orders')('finished.subject', {
                number: orderNumber(order.number, locale),
            }),
            shop,
        ),
    content: ({ order }, shop, locale) => {
        const t = textIn(locale, 'orders');

        return {
            closing: <OrderHelp locale={locale} shop={shop} />,
            order,
            text: t('finished.text'),
            title: t('finished.title'),
        };
    },
    isStillUseful: whileOrderIs(OrderState.PickedUp),
});

export const orderCancelled = defineOrderMail({
    kind: MessageKind.OrderCancelled,
    label: 'Geannuleerd',
    values: OrderValues,
    subject: ({ order }, shop, locale) =>
        withShopName(
            textIn(locale, 'orders')('cancelled.subject', {
                number: orderNumber(order.number, locale),
            }),
            shop,
        ),
    content: ({ order }, _, locale) => {
        const t = textIn(locale, 'orders');

        return {
            order,
            showsContact: false,
            text: t('cancelled.text', { number: order.number }),
            title: t('cancelled.title'),
        };
    },
    isStillUseful: whileOrderIs(OrderState.Cancelled),
});

export const orderCancelledShort = defineOrderMail({
    kind: MessageKind.OrderCancelledShort,
    label: 'Geannuleerd, standaard',
    values: OrderValues,
    subject: ({ order }, shop, locale) => {
        const subject = textIn(locale, 'orders')('cancelledShort.subject', {
            number: order.number,
        });

        return `[${shop.name}]: ${subject}`;
    },
    content: ({ order }, _, locale) => {
        const t = textIn(locale, 'orders');

        return {
            greets: false,
            order,
            text: t('cancelledShort.text', {
                number: orderNumber(order.number, locale),
            }),
            title: t('cancelledShort.title', { number: order.number }),
        };
    },
    isStillUseful: whileOrderIs(OrderState.Cancelled),
});

export const withdrawalReceived = defineMessage({
    kind: MessageKind.WithdrawalReceived,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Annulering aangevraagd',
    values: PersonValues.extend({
        askedAt: Moment,
        number: z.string(),
        placedAt: Moment,
    }),
    subject: ({ number }, shop, locale) =>
        withShopName(
            textIn(locale, 'orders')('withdrawal.subject', {
                number: orderNumber(number, locale),
            }),
            shop,
        ),
    body: ({ askedAt, firstName, number, placedAt }, shop, locale) => {
        const facts = textIn(locale, 'order');
        const t = textIn(locale, 'orders');
        const text = t('withdrawal.text');

        return (
            <Mail
                locale={locale}
                preview={text}
                shop={shop}
                title={t('withdrawal.title')}
            >
                <Greeting locale={locale} name={firstName} />
                <Paragraph>{text}</Paragraph>
                <Facts
                    locale={locale}
                    rows={[
                        {
                            isLatin: true,
                            label: facts('facts.order'),
                            value: `#${number}`,
                        },
                        {
                            label: facts('facts.placedOn'),
                            value: momentText(placedAt, locale),
                        },
                        {
                            label: t('withdrawal.askedOn'),
                            value: momentText(askedAt, locale),
                        },
                    ]}
                />
                <Paragraph>{t('withdrawal.next')}</Paragraph>
            </Mail>
        );
    },
    isStillUseful: always,
});
