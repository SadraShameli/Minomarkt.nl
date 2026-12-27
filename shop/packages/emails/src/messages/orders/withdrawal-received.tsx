import * as z from 'zod';

import { Moment } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Facts, Greeting, Paragraph } from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { always } from '@minomarkt/emails/lib/useful';
import { PersonValues } from '@minomarkt/emails/lib/values';

const TEXT = 'We hebben je verzoek om deze bestelling te herroepen ontvangen.';

export const withdrawalReceived = defineMessage({
    kind: MessageKind.WithdrawalReceived,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Annulering aangevraagd',
    startsOn: false,
    values: PersonValues.extend({
        askedAt: Moment,
        number: z.string(),
        placedAt: Moment,
    }),
    subject: ({ number }, shop) =>
        withShopName(`Verzoek ontvangen voor bestelling #${number}`, shop),
    body: ({ askedAt, firstName, number, placedAt }, shop) => (
        <Mail preview={TEXT} shop={shop} title="Je verzoek is ontvangen">
            <Greeting name={firstName} />
            <Paragraph>{TEXT}</Paragraph>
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
