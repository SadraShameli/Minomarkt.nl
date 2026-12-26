import {
    STAFF_PASSWORD_MINUTES,
    validityText,
} from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { LinkMail, NOT_ASKED } from '../../layout/link-mail.tsx';
import { onDashboard } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { untilExpired } from '../../lib/useful.ts';
import { PersonalLinkValues } from '../../lib/values.ts';

export const staffPasswordReset = defineMessage({
    kind: MessageKind.StaffPasswordReset,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuw wachtwoord voor een medewerker',
    startsOn: true,
    values: PersonalLinkValues,
    subject: (_, shop) => withShopName('Stel je wachtwoord opnieuw in', shop),
    body: ({ address, firstName }, shop) => (
        <LinkMail
            button="Wachtwoord opnieuw instellen"
            firstName={firstName}
            href={onDashboard(address, shop)}
            shop={shop}
            smallPrint={`Deze link werkt ${validityText(STAFF_PASSWORD_MINUTES)} en eenmalig. ${NOT_ASKED}`}
            text={`Er is een aanvraag gedaan voor een nieuw wachtwoord voor je medewerkersaccount bij ${shop.name}.`}
            title="Stel je wachtwoord opnieuw in"
        />
    ),
    isStillUseful: untilExpired,
});
