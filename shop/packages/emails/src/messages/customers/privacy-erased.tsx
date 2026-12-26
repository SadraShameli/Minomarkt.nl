import * as z from 'zod';

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { Paragraph } from '../../layout/blocks.tsx';
import { Mail } from '../../layout/layout.tsx';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';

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
