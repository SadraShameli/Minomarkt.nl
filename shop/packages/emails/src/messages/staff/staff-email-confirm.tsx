import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { LinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { onDashboard } from '@minomarkt/emails/lib/addresses';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { untilExpired } from '@minomarkt/emails/lib/useful';
import { LinkValues } from '@minomarkt/emails/lib/values';

export const staffEmailConfirm = defineMessage({
    kind: MessageKind.StaffEmailConfirm,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'E-mailadres van een medewerker bevestigen',
    startsOn: true,
    values: LinkValues,
    subject: (_, shop) => withShopName('Bevestig je e-mailadres', shop),
    body: ({ address }, shop) => (
        <LinkMail
            button="E-mailadres bevestigen"
            href={onDashboard(address, shop)}
            shop={shop}
            smallPrint={NOT_ASKED}
            text="Bevestig dit e-mailadres voor je medewerkersaccount."
            title="Bevestig je e-mailadres"
        />
    ),
    isStillUseful: untilExpired,
});
