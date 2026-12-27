import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Greeting, Paragraph, TextLink } from '@minomarkt/emails/layout/blocks';
import { Mail } from '@minomarkt/emails/layout/layout';
import { ACCOUNT_PAGE, onSite } from '@minomarkt/emails/lib/addresses';
import { always } from '@minomarkt/emails/lib/useful';
import { PersonValues } from '@minomarkt/emails/lib/values';

export const accountCreated = defineMessage({
    kind: MessageKind.AccountCreated,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuw account, eigen wachtwoord',
    startsOn: true,
    values: PersonValues,
    subject: (_, shop) => `Je account bij ${shop.name} is aangemaakt!`,
    body: ({ firstName }, shop) => (
        <Mail
            preview={`Bedankt voor het aanmaken van een account op ${shop.name}.`}
            shop={shop}
            title={`Welkom bij ${shop.name}`}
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
