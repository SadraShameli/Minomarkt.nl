import {
    defineMessage,
    MessageGroup,
    type ShopDetails,
} from '@minomarkt/emails/define';
import {
    Action,
    Facts,
    Greeting,
    OrderAgain,
    OrderHelp,
    Paragraph,
    RefundedOrder,
    TextLink,
} from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { defineOrderMail } from '@minomarkt/emails/layout/order-mail';
import { LinkAddress, pageOnSite } from '@minomarkt/emails/lib/addresses';
import { orderNumber } from '@minomarkt/emails/lib/order-number';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { textIn } from '@minomarkt/emails/lib/text-in';
import { always, whileOrderIs } from '@minomarkt/emails/lib/useful';
import { OrderValues, PersonValues } from '@minomarkt/emails/lib/values';
import { amountText } from '@minomarkt/shared/amounts';
import { Cents } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import * as z from 'zod';

interface PayOrderProps {
    address: LinkAddress;
    locale: Locale;
    shop: ShopDetails;
}

function PayOrder({ address, locale, shop }: PayOrderProps) {
    return (
        <Action href={pageOnSite(address, shop, locale)}>
            {textIn(locale, 'payments')('pay')}
        </Action>
    );
}

export const orderOnHold = defineOrderMail({
    kind: MessageKind.OrderOnHold,
    label: 'In de wacht',
    values: OrderValues,
    subject: (_, shop, locale) =>
        textIn(locale, 'orders')('received.subject', { shop: shop.name }),
    content: ({ order }, shop, locale) => ({
        closing: <OrderHelp locale={locale} shop={shop} />,
        order,
        text: textIn(locale, 'payments')('onHold'),
        title: textIn(locale, 'orders')('thanks'),
    }),
    isStillUseful: whileOrderIs(OrderState.WaitingForPayment),
});

export const paymentLink = defineOrderMail({
    kind: MessageKind.PaymentLink,
    label: 'Betaallink',
    values: OrderValues.extend({
        changed: z.boolean(),
        payAddress: LinkAddress,
    }),
    subject: ({ order }, shop, locale) =>
        textIn(locale, 'orders')('details.subject', {
            number: orderNumber(order.number, locale),
            shop: shop.name,
        }),
    content: ({ changed, order, payAddress }, shop, locale) => ({
        children: <PayOrder address={payAddress} locale={locale} shop={shop} />,
        closing: <OrderHelp locale={locale} shop={shop} />,
        order,
        text: textIn(
            locale,
            'payments',
        )(changed ? 'link.changed' : 'link.text'),
        title: textIn(locale, 'orders')('details.title', {
            number: orderNumber(order.number, locale),
        }),
    }),
    isStillUseful: whileOrderIs(
        OrderState.WaitingForPayment,
        ...TO_BE_PICKED_UP,
    ),
});

export const paymentFailed = defineOrderMail({
    kind: MessageKind.PaymentFailed,
    label: 'Betaling mislukt',
    values: OrderValues.extend({ payAddress: LinkAddress }),
    subject: (_, shop, locale) =>
        textIn(locale, 'payments')('failed.subject', { shop: shop.name }),
    content: ({ order, payAddress }, shop, locale) => {
        const t = textIn(locale, 'payments');

        return {
            children: (
                <PayOrder address={payAddress} locale={locale} shop={shop} />
            ),
            closing: <OrderHelp locale={locale} shop={shop} />,
            order,
            text: t('failed.text'),
            title: t('failed.title'),
        };
    },
    isStillUseful: whileOrderIs(OrderState.WaitingForPayment),
});

export const orderUnpaid = defineOrderMail({
    kind: MessageKind.OrderUnpaid,
    label: 'Geannuleerd, niet betaald',
    values: OrderValues.extend({
        payAddress: LinkAddress.nullable(),
    }),
    subject: ({ order }, shop, locale) =>
        withShopName(
            textIn(locale, 'payments')('unpaid.subject', {
                number: orderNumber(order.number, locale),
            }),
            shop,
        ),
    content: ({ order, payAddress }, shop, locale) => {
        const t = textIn(locale, 'payments');

        return {
            children: (
                <>
                    <OrderAgain
                        address={order.againAddress}
                        locale={locale}
                        shop={shop}
                    />
                    {payAddress && (
                        <Paragraph>
                            {t.rich('unpaid.stillFree', {
                                link: (words) => (
                                    <TextLink
                                        href={pageOnSite(
                                            payAddress,
                                            shop,
                                            locale,
                                        )}
                                    >
                                        {words}
                                    </TextLink>
                                ),
                            })}
                        </Paragraph>
                    )}
                </>
            ),
            order,
            showsContact: false,
            text: t('unpaid.text', { number: order.number }),
            title: t('unpaid.title'),
        };
    },
    isStillUseful: whileOrderIs(
        OrderState.PaymentExpired,
        OrderState.Cancelled,
    ),
});

export const orderRefunded = defineOrderMail({
    kind: MessageKind.OrderRefunded,
    label: 'Terugbetaald',
    values: OrderValues,
    subject: ({ order }, shop, locale) =>
        textIn(locale, 'payments')('refunded.subject', {
            number: orderNumber(order.number, locale),
            shop: shop.name,
        }),
    content: ({ order }, shop, locale) => {
        const t = textIn(locale, 'payments');

        return {
            children: (
                <RefundedOrder
                    address={order.address}
                    locale={locale}
                    shop={shop}
                />
            ),
            closing: <OrderHelp locale={locale} shop={shop} />,
            order,
            text: t('refunded.text'),
            title: t('refunded.title', { number: order.number }),
        };
    },
    isStillUseful: always,
});

export const orderPartRefunded = defineOrderMail({
    kind: MessageKind.OrderPartRefunded,
    label: 'Gedeeltelijk terugbetaald',
    values: OrderValues.extend({
        amountCents: Cents,
        changed: z.boolean(),
    }),
    subject: ({ order }, shop, locale) =>
        textIn(locale, 'payments')('partRefunded.subject', {
            number: orderNumber(order.number, locale),
            shop: shop.name,
        }),
    content: ({ amountCents, changed, order }, shop, locale) => {
        const t = textIn(locale, 'payments');

        return {
            children: (
                <RefundedOrder
                    address={order.address}
                    locale={locale}
                    shop={shop}
                />
            ),
            closing: <OrderHelp locale={locale} shop={shop} />,
            order,
            text: changed
                ? t('partRefunded.changed', {
                      amount: amountText(amountCents, { locale }),
                  })
                : t('partRefunded.text'),
            title: t('partRefunded.title', { number: order.number }),
        };
    },
    isStillUseful: always,
});

export const paymentReturned = defineMessage({
    kind: MessageKind.PaymentReturned,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Dubbele betaling terugbetaald',
    values: PersonValues.extend({ amountCents: Cents, number: z.string() }),
    subject: ({ amountCents }, shop, locale) =>
        withShopName(
            textIn(locale, 'payments')('returned.subject', {
                amount: amountText(amountCents, { locale }),
            }),
            shop,
        ),
    body: ({ amountCents, firstName, number }, shop, locale) => {
        const t = textIn(locale, 'payments');
        const amount = amountText(amountCents, { locale });
        const text = t('returned.text', { amount });

        return (
            <Mail
                locale={locale}
                preview={text}
                shop={shop}
                title={t('returned.title')}
            >
                <Greeting locale={locale} name={firstName} />
                <Paragraph>{text}</Paragraph>
                <Facts
                    locale={locale}
                    rows={[
                        {
                            isLatin: true,
                            label: textIn(locale, 'order')('facts.order'),
                            value: `#${number}`,
                        },
                        { label: t('amount'), value: amount },
                    ]}
                />
            </Mail>
        );
    },
    isStillUseful: always,
});
