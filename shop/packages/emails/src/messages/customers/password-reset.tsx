import { LINK_MINUTES, validityText } from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { LinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { onSite } from '@minomarkt/emails/lib/addresses';
import { untilExpired } from '@minomarkt/emails/lib/useful';
import { PersonalLinkValues } from '@minomarkt/emails/lib/values';

export const passwordReset = defineMessage({
    kind: MessageKind.PasswordReset,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuw wachtwoord',
    startsOn: true,
    values: PersonalLinkValues,
    subject: (_, shop) => `Reset je wachtwoord voor ${shop.name}`,
    body: ({ address, firstName }, shop) => (
        <LinkMail
            button="Wachtwoord opnieuw instellen"
            firstName={firstName}
            href={onSite(address, shop)}
            shop={shop}
            smallPrint={`Deze link werkt ${validityText(LINK_MINUTES[LinkKind.SetPassword])} en eenmalig. ${NOT_ASKED}`}
            text={`Er is een aanvraag gedaan voor een nieuw wachtwoord voor je account op ${shop.name}.`}
            title="Reset je wachtwoord"
        />
    ),
    isStillUseful: untilExpired,
});
