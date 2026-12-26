import * as z from 'zod';

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { Greeting, Paragraph } from '../../layout/blocks.tsx';
import { Mail } from '../../layout/layout.tsx';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';

export const formReceipt = defineMessage({
    kind: MessageKind.FormReceipt,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Bevestiging aan de afzender',
    startsOn: true,
    values: z.object({}),
    subject: (_, shop) => withShopName('We hebben je bericht ontvangen', shop),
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
