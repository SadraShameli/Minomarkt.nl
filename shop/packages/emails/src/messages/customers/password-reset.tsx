import { LINK_MINUTES, validityText } from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';

import { defineMessage, MessageGroup } from '../../define.ts';
import { LinkMail, NOT_ASKED } from '../../layout/link-mail.tsx';
import { onSite } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { untilExpired } from '../../lib/useful.ts';
import { PersonalLinkValues } from '../../lib/values.ts';

export const passwordReset = defineMessage({
    kind: MessageKind.PasswordReset,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuw wachtwoord',
    startsOn: true,
    values: PersonalLinkValues,
    subject: (_, shop) => withShopName('Stel je wachtwoord opnieuw in', shop),
    body: ({ address, firstName }, shop) => (
        <LinkMail
            button="Wachtwoord opnieuw instellen"
            firstName={firstName}
            href={onSite(address, shop)}
            shop={shop}
            smallPrint={`Deze link werkt ${validityText(LINK_MINUTES[LinkKind.SetPassword])} en eenmalig. ${NOT_ASKED}`}
            text={`Er is een aanvraag gedaan voor een nieuw wachtwoord voor je account op ${shop.name}.`}
            title="Stel je wachtwoord opnieuw in"
        />
    ),
    isStillUseful: untilExpired,
});
