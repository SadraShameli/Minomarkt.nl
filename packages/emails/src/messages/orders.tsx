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
import { withShopName } from '@minomarkt/emails/lib/subject';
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
import { dateText, momentText } from '@minomarkt/shared/format';
import { LONGEST_NOTE, Moment } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LatePayment, OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import * as z from 'zod';

function subjectOf({ late, number, pickup }: CustomerOrder): string {
    if (late === LatePayment.Over) {
        return `Bestelling #${number} betaald, bel ons voor een nieuw afhaalmoment`;
    }

    const moment = pickup
        ? pickupTextWithoutYear(pickup)
        : 'Nog niet ingepland';
    return `Bestelling #${number} ontvangen, klaar op ${moment}`;
}

function textOf({ late }: CustomerOrder, { name, phone }: ShopDetails): string {
    return late === LatePayment.Over
        ? `Je betaling is binnen, maar je afhaalmoment was toen al voorbij. Bel ons op ${phone}, dan spreken we een nieuw moment af.`
        : `Bedankt voor je bestelling bij ${name}. We hebben deze ontvangen en gaan ermee aan de slag.`;
}

export const orderConfirmed = defineOrderMail({
    kind: MessageKind.OrderConfirmed,
    label: 'Afhaalbevestiging',
    values: OrderValues,
    subject: ({ order }, shop) => withShopName(subjectOf(order), shop),
    content: ({ order }, shop) => ({
        order,
        text: textOf(order, shop),
        title: 'Bedankt voor je bestelling',
    }),
    isStillUseful: whileOrderIs(...TO_BE_PICKED_UP),
});

export const orderReceivedShort = defineOrderMail({
    kind: MessageKind.OrderReceivedShort,
    label: 'Bestelling ontvangen',
    values: OrderValues,
    subject: (_, shop) => `Je bestelling bij ${shop.name} is ontvangen!`,
    content: ({ order }, shop) => ({
        closing: <OrderHelp shop={shop} />,
        order,
        text: `We hebben je bestelling #${order.number} ontvangen en verwerken deze nu.`,
        title: 'Bedankt voor je bestelling',
    }),
    isStillUseful: whileOrderIs(...TO_BE_PICKED_UP),
});

export const orderDetails = defineOrderMail({
    kind: MessageKind.OrderDetails,
    label: 'Bestelgegevens',
    values: OrderValues,
    subject: ({ order }, shop) =>
        `Details voor bestelling #${order.number} op ${shop.name}`,
    content: ({ order }, shop) => ({
        closing: <OrderHelp shop={shop} />,
        order,
        text: `Hier zijn de details van je bestelling van ${dateText(order.placedAt)}:`,
        title: `Details voor bestelling #${order.number}`,
    }),
    isStillUseful: always,
});

export const orderNote = defineOrderMail({
    kind: MessageKind.OrderNote,
    label: 'Notitie bij bestelling',
    values: OrderValues.extend({
        note: z.string().min(1).max(LONGEST_NOTE),
    }),
    subject: (_, shop) =>
        `Er is een opmerking toegevoegd aan je bestelling ${shop.name}`,
    content: ({ note, order }, shop) => ({
        children: <Quote>{note}</Quote>,
        closing: <OrderHelp shop={shop} />,
        order,
        text: 'Er is een notitie toegevoegd aan je bestelling:',
        title: 'Een notitie is toegevoegd aan je bestelling',
    }),
    isStillUseful: always,
});

export const orderReminder = defineOrderMail({
    kind: MessageKind.OrderReminder,
    label: 'Afhaalherinnering',
    values: OrderValues,
    subject: ({ order }, shop) =>
        withShopName(
            order.pickup
                ? `Vandaag ${order.pickup.start}–${order.pickup.end} → bestelling #${order.number} ophalen`
                : `Vandaag → bestelling #${order.number} ophalen`,
            shop,
        ),
    content: ({ order }) => ({
        order,
        showsContact: false,
        text: 'Een korte herinnering aan je afhaalmoment van vandaag. We laten het je weten zodra je bestelling klaarstaat.',
        title: 'Herinnering: je afhaalmoment',
    }),
    isStillUseful: beforePickup,
});

export const orderReady = defineOrderMail({
    kind: MessageKind.OrderReady,
    label: 'Klaar om op te halen',
    values: OrderValues,
    subject: ({ order }, shop) =>
        withShopName(`Bestelling #${order.number} klaar om op te halen`, shop),
    content: ({ order }, shop) => ({
        children: <OrderAgain address={order.againAddress} shop={shop} />,
        order,
        text: 'Goed nieuws: je bestelling staat klaar om opgehaald te worden.',
        title: 'Je bestelling staat klaar',
    }),
    isStillUseful: whileOrderIs(OrderState.Ready),
});

export const orderFinished = defineOrderMail({
    kind: MessageKind.OrderFinished,
    label: 'Bestelling afgerond',
    values: OrderValues,
    subject: ({ order }, shop) =>
        withShopName(`Je bestelling #${order.number} is nu afgerond`, shop),
    content: ({ order }, shop) => ({
        closing: <OrderHelp shop={shop} />,
        order,
        text: 'We hebben je bestelling verwerkt.',
        title: 'Je bestelling is afgerond',
    }),
    isStillUseful: whileOrderIs(OrderState.PickedUp),
});

export const orderCancelled = defineOrderMail({
    kind: MessageKind.OrderCancelled,
    label: 'Geannuleerd',
    values: OrderValues,
    subject: ({ order }, shop) =>
        withShopName(`Bestelling #${order.number} geannuleerd`, shop),
    content: ({ order }) => ({
        order,
        showsContact: false,
        text: `Je bestelling ${order.number} is geannuleerd. Heb je vragen? Neem dan contact met ons op, we helpen je graag verder.`,
        title: 'Je bestelling is geannuleerd',
    }),
    isStillUseful: whileOrderIs(OrderState.Cancelled),
});

export const orderCancelledShort = defineOrderMail({
    kind: MessageKind.OrderCancelledShort,
    label: 'Geannuleerd, standaard',
    values: OrderValues,
    subject: ({ order }, shop) =>
        `[${shop.name}]: Je bestelling met nr. ${order.number} is geannuleerd`,
    content: ({ order }) => ({
        greets: false,
        order,
        text: `We laten je weten dat je bestelling #${order.number} is geannuleerd.`,
        title: `Bestelling geannuleerd: nr. ${order.number}`,
    }),
    isStillUseful: whileOrderIs(OrderState.Cancelled),
});

const WITHDRAWAL_TEXT =
    'We hebben je verzoek om deze bestelling te herroepen ontvangen.';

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
    subject: ({ number }, shop) =>
        withShopName(`Verzoek ontvangen voor bestelling #${number}`, shop),
    body: ({ askedAt, firstName, number, placedAt }, shop) => (
        <Mail
            preview={WITHDRAWAL_TEXT}
            shop={shop}
            title="Je verzoek is ontvangen"
        >
            <Greeting name={firstName} />
            <Paragraph>{WITHDRAWAL_TEXT}</Paragraph>
            <Facts
                rows={[
                    { label: 'Bestelling', value: `#${number}` },
                    { label: 'Geplaatst op', value: momentText(placedAt) },
                    { label: 'Aangevraagd op', value: momentText(askedAt) },
                ]}
            />
            <Paragraph>
                We bekijken je verzoek en nemen contact met je op over de
                volgende stappen, ook over het geld dat je terugkrijgt.
            </Paragraph>
        </Mail>
    ),
    isStillUseful: always,
});
