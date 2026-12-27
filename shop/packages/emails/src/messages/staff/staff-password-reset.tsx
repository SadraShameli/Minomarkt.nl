import {
    STAFF_PASSWORD_MINUTES,
    validityText,
} from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { LinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { onDashboard } from '@minomarkt/emails/lib/addresses';
import { untilExpired } from '@minomarkt/emails/lib/useful';
import { PersonalLinkValues } from '@minomarkt/emails/lib/values';

export const staffPasswordReset = defineMessage({
    kind: MessageKind.StaffPasswordReset,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuw wachtwoord voor een medewerker',
    startsOn: true,
    values: PersonalLinkValues,
    subject: (_, shop) => `Reset je wachtwoord voor ${shop.name}`,
    body: ({ address, firstName }, shop) => (
        <LinkMail
            button="Wachtwoord opnieuw instellen"
            firstName={firstName}
            href={onDashboard(address, shop)}
            shop={shop}
            smallPrint={`Deze link werkt ${validityText(STAFF_PASSWORD_MINUTES)} en eenmalig. ${NOT_ASKED}`}
            text={`Er is een aanvraag gedaan voor een nieuw wachtwoord voor je medewerkersaccount bij ${shop.name}.`}
            title="Reset je wachtwoord"
        />
    ),
    isStillUseful: untilExpired,
});
