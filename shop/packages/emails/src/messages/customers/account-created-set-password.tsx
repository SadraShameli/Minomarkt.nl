import { LINK_MINUTES, validityText } from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { defineMessage, MessageGroup } from '../../define.ts';
import { Paragraph, TextLink } from '../../layout/blocks.tsx';
import { LinkMail } from '../../layout/link-mail.tsx';
import { ACCOUNT_PAGE, onSite } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { untilExpired } from '../../lib/useful.ts';
import { PersonalLinkValues } from '../../lib/values.ts';

export const accountCreatedSetPassword = defineMessage({
    kind: MessageKind.AccountCreatedSetPassword,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuw account, wachtwoord instellen',
    startsOn: true,
    values: PersonalLinkValues,
    subject: (_, shop) => withShopName('Welkom bij je account', shop),
    body: ({ address, firstName }, shop) => (
        <LinkMail
            button="Stel je wachtwoord in"
            firstName={firstName}
            href={onSite(address, shop)}
            shop={shop}
            smallPrint={`Deze link werkt ${validityText(LINK_MINUTES[LinkKind.SetPassword])} en eenmalig.`}
            text={`Bedankt voor het aanmaken van een account op ${shop.name}.`}
            title="Welkom bij je account"
        >
            <Paragraph>
                <TextLink href={onSite(ACCOUNT_PAGE, shop)}>
                    Mijn account bekijken
                </TextLink>
            </Paragraph>
        </LinkMail>
    ),
    isStillUseful: untilExpired,
});
