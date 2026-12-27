import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import {
    Action,
    Facts,
    Greeting,
    OrderAgain,
    OrderHelp,
    Paragraph,
    RefundReceipt,
    TextLink,
} from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { defineOrderMail } from '@minomarkt/emails/layout/order-mail';
import { LinkAddress, onSite } from '@minomarkt/emails/lib/addresses';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { always, whileOrderIs } from '@minomarkt/emails/lib/useful';
import { OrderValues, PersonValues } from '@minomarkt/emails/lib/values';
import { amountText } from '@minomarkt/shared/amounts';
import { Cents } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import * as z from 'zod';

export const orderOnHold = defineOrderMail({
    kind: MessageKind.OrderOnHold,
    label: 'In de wacht',
    values: OrderValues,
    subject: (_, shop) => `Je bestelling bij ${shop.name} is ontvangen!`,
    content: ({ order }, shop) => ({
        closing: <OrderHelp shop={shop} />,
        order,
        text: 'We hebben je bestelling ontvangen en verwerken deze zodra de betaling is bevestigd.',
        title: 'Bedankt voor je bestelling',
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
    subject: ({ order }, shop) =>
        `Details voor bestelling #${order.number} op ${shop.name}`,
    content: ({ changed, order, payAddress }, shop) => ({
        children: (
            <Action href={onSite(payAddress, shop)}>Bestelling betalen</Action>
        ),
        closing: <OrderHelp shop={shop} />,
        order,
        text: changed
            ? 'Je bestelling is gewijzigd. Betaal het verschil via onderstaande link of bij het afhalen:'
            : 'Er is een bestelling voor je aangemaakt. Betaal via onderstaande link wanneer je er klaar voor bent:',
        title: `Details voor bestelling #${order.number}`,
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
    subject: (_, shop) => `Je bestelling op ${shop.name} is mislukt`,
    content: ({ order, payAddress }, shop) => ({
        children: (
            <Action href={onSite(payAddress, shop)}>Bestelling betalen</Action>
        ),
        closing: <OrderHelp shop={shop} />,
        order,
        text: 'Helaas is de betaling voor je bestelling mislukt. Probeer het opnieuw via onderstaande knop.',
        title: 'Sorry, je bestelling is mislukt',
    }),
    isStillUseful: whileOrderIs(OrderState.WaitingForPayment),
});

export const orderUnpaid = defineOrderMail({
    kind: MessageKind.OrderUnpaid,
    label: 'Geannuleerd, niet betaald',
    values: OrderValues.extend({
        payAddress: LinkAddress.nullable(),
    }),
    subject: ({ order }, shop) =>
        withShopName(
            `Betaling niet gelukt, bestelling #${order.number} geannuleerd`,
            shop,
        ),
    content: ({ order, payAddress }, shop) => ({
        children: (
            <>
                <OrderAgain address={order.againAddress} shop={shop} />
                {payAddress && (
                    <Paragraph>
                        Is je afhaalmoment nog vrij?{' '}
                        <TextLink href={onSite(payAddress, shop)}>
                            Betaal deze bestelling alsnog
                        </TextLink>
                    </Paragraph>
                )}
            </>
        ),
        order,
        showsContact: false,
        text: `Omdat de betaling niet is gelukt, hebben we bestelling ${order.number} geannuleerd. Er is niets afgeschreven.`,
        title: 'Je betaling is niet gelukt',
    }),
    isStillUseful: whileOrderIs(
        OrderState.PaymentExpired,
        OrderState.Cancelled,
    ),
});

export const orderRefunded = defineOrderMail({
    kind: MessageKind.OrderRefunded,
    label: 'Terugbetaald',
    values: OrderValues,
    subject: ({ order }, shop) =>
        `Je bestelling #${order.number} bij ${shop.name} is terugbetaald`,
    content: ({ order }, shop) => ({
        children: <RefundReceipt address={order.address} shop={shop} />,
        closing: <OrderHelp shop={shop} />,
        order,
        text: 'Je bestelling is terugbetaald. Hieronder vind je de details.',
        title: `Bestelling terugbetaald: ${order.number}`,
    }),
    isStillUseful: always,
});

export const orderPartRefunded = defineOrderMail({
    kind: MessageKind.OrderPartRefunded,
    label: 'Gedeeltelijk terugbetaald',
    values: OrderValues.extend({
        amountCents: Cents,
        changed: z.boolean(),
    }),
    subject: ({ order }, shop) =>
        `Je bestelling #${order.number} bij ${shop.name} is gedeeltelijk terugbetaald`,
    content: ({ amountCents, changed, order }, shop) => ({
        children: <RefundReceipt address={order.address} shop={shop} />,
        closing: <OrderHelp shop={shop} />,
        order,
        text: changed
            ? `Je bestelling is gewijzigd. Het verschil van ${amountText(amountCents)} gaat naar je terug.`
            : 'Je bestelling is gedeeltelijk terugbetaald. Hieronder vind je de details.',
        title: `Gedeeltelijke terugbetaling: bestelling ${order.number}`,
    }),
    isStillUseful: always,
});

export const paymentReturned = defineMessage({
    kind: MessageKind.PaymentReturned,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Dubbele betaling terugbetaald',
    values: PersonValues.extend({ amountCents: Cents, number: z.string() }),
    subject: ({ amountCents }, shop) =>
        withShopName(
            `We betalen ${amountText(amountCents)} aan je terug`,
            shop,
        ),
    body: ({ amountCents, firstName, number }, shop) => {
        const amount = amountText(amountCents);
        const text = `We kregen een betaling te veel van je. ${amount} gaat terug naar je rekening.`;

        return (
            <Mail preview={text} shop={shop} title="Je krijgt geld terug">
                <Greeting name={firstName} />
                <Paragraph>{text}</Paragraph>
                <Facts
                    rows={[
                        { label: 'Bestelling', value: `#${number}` },
                        { label: 'Bedrag', value: amount },
                    ]}
                />
            </Mail>
        );
    },
    isStillUseful: always,
});
