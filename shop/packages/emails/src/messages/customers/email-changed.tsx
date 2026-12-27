import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Greeting, Paragraph, TextLink } from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { always } from '@minomarkt/emails/lib/useful';
import { PersonValues } from '@minomarkt/emails/lib/values';

export const emailChanged = defineMessage({
    kind: MessageKind.EmailChanged,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'E-mailadres gewijzigd',
    startsOn: true,
    values: PersonValues,
    subject: (_, shop) => withShopName('Je e-mailadres is gewijzigd', shop),
    body: ({ firstName }, shop) => (
        <Mail
            preview="Het e-mailadres van je account is gewijzigd."
            shop={shop}
            title="Je e-mailadres is gewijzigd"
        >
            <Greeting name={firstName} />
            <Paragraph>
                Het e-mailadres van je account is gewijzigd.
            </Paragraph>
            <Paragraph>
                Was jij dit niet? Neem dan contact met ons op via {shop.phone}{' '}
                of{' '}
                <TextLink href={`mailto:${shop.email}`}>
                    {shop.email}
                </TextLink>
                .
            </Paragraph>
        </Mail>
    ),
    isStillUseful: always,
});
