import * as z from 'zod';

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Greeting, Paragraph } from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { always } from '@minomarkt/emails/lib/useful';

export const formReceipt = defineMessage({
    kind: MessageKind.FormReceipt,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Bevestiging aan de afzender',
    startsOn: true,
    values: z.object({}),
    subject: () => 'We hebben je bericht ontvangen',
    body: (_, shop) => (
        <Mail
            preview={`Bedankt voor je bericht aan ${shop.name}.`}
            shop={shop}
            title="We hebben je bericht ontvangen"
        >
            <Greeting name="" />
            <Paragraph>
                Bedankt voor je bericht aan {shop.name}. We hebben het goed
                ontvangen en nemen zo snel mogelijk contact met je op.
            </Paragraph>
            <Paragraph>
                Met vriendelijke groet,
                <br />
                {shop.name}
            </Paragraph>
        </Mail>
    ),
    isStillUseful: always,
});
