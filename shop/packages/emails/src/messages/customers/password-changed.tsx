import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { Greeting, Paragraph } from '../../layout/blocks.tsx';
import { Mail } from '../../layout/layout.tsx';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';
import { PersonValues } from '../../lib/values.ts';

export const passwordChanged = defineMessage({
    kind: MessageKind.PasswordChanged,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Wachtwoord gewijzigd',
    startsOn: true,
    values: PersonValues,
    subject: (_, shop) => withShopName('Je wachtwoord is gewijzigd', shop),
    body: ({ firstName }, shop) => (
        <Mail
            preview={`Het wachtwoord van je account bij ${shop.name} is gewijzigd.`}
            shop={shop}
            title="Je wachtwoord is gewijzigd"
        >
            <Greeting name={firstName} />
            <Paragraph>
                {`Het wachtwoord van je account bij ${shop.name} is gewijzigd.`}
            </Paragraph>
            <Paragraph>
                Was jij dit niet? Neem dan meteen contact met ons op.
            </Paragraph>
        </Mail>
    ),
    isStillUseful: always,
});
