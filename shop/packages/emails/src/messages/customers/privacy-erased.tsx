import * as z from 'zod';

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Paragraph } from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { always } from '@minomarkt/emails/lib/useful';

export const privacyErased = defineMessage({
    kind: MessageKind.PrivacyErased,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Gegevens gewist',
    startsOn: true,
    values: z.object({}),
    subject: (_, shop) => withShopName('Je gegevens zijn gewist', shop),
    body: (_, shop) => (
        <Mail
            preview="Je gegevens zijn gewist."
            shop={shop}
            title="Je gegevens zijn gewist"
        >
            <Paragraph>Je gegevens zijn gewist.</Paragraph>
            <Paragraph>
                We bewaren alleen de bedragen en gerechten van je bestellingen,
                omdat de Belastingdienst dat vraagt. Je naam en contactgegevens
                staan daar niet meer bij.
            </Paragraph>
        </Mail>
    ),
    isStillUseful: always,
});
