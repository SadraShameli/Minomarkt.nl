import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { Greeting, Paragraph, TextLink } from '../../layout/blocks.tsx';
import { Mail } from '../../layout/layout.tsx';
import { ACCOUNT_PAGE, onSite } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';
import { PersonValues } from '../../lib/values.ts';

export const accountCreated = defineMessage({
    kind: MessageKind.AccountCreated,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuw account, eigen wachtwoord',
    startsOn: true,
    values: PersonValues,
    subject: (_, shop) => withShopName('Welkom bij je account', shop),
    body: ({ firstName }, shop) => (
        <Mail
            preview={`Bedankt voor het aanmaken van een account op ${shop.name}.`}
            shop={shop}
            title="Welkom bij je account"
        >
            <Greeting name={firstName} />
            <Paragraph>
                {`Bedankt voor het aanmaken van een account op ${shop.name}.`}
            </Paragraph>
            <Paragraph>
                <TextLink href={onSite(ACCOUNT_PAGE, shop)}>
                    Mijn account bekijken
                </TextLink>
            </Paragraph>
        </Mail>
    ),
    isStillUseful: always,
});
