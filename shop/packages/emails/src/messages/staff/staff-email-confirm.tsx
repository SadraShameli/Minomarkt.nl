import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { LinkMail, NOT_ASKED } from '../../layout/link-mail.tsx';
import { onDashboard } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { untilExpired } from '../../lib/useful.ts';
import { LinkValues } from '../../lib/values.ts';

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
