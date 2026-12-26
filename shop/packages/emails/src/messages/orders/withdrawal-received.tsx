import * as z from 'zod';

import { Moment } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { Facts, Greeting, Paragraph } from '../../layout/blocks.tsx';
import { Mail } from '../../layout/layout.tsx';
import { momentText } from '../../lib/dutch.ts';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';
import { PersonValues } from '../../lib/values.ts';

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
