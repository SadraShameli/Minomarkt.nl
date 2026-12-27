import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Facts, Greeting, Paragraph } from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { always } from '@minomarkt/emails/lib/useful';
import { PersonValues } from '@minomarkt/emails/lib/values';
import { amountText } from '@minomarkt/shared/amounts';
import { Cents } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import * as z from 'zod';

export const paymentReturned = defineMessage({
    kind: MessageKind.PaymentReturned,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Dubbele betaling terugbetaald',
    startsOn: true,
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
