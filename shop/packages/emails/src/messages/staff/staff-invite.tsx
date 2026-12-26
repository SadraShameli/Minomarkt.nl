import {
    STAFF_INVITE_MINUTES,
    validityText,
} from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { LinkMail } from '../../layout/link-mail.tsx';
import { onDashboard } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { untilExpired } from '../../lib/useful.ts';
import { PersonalLinkValues } from '../../lib/values.ts';

export const staffInvite = defineMessage({
    kind: MessageKind.StaffInvite,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Uitnodiging voor het dashboard',
    startsOn: true,
    values: PersonalLinkValues,
    subject: (_, shop) => withShopName('Uitnodiging voor het dashboard', shop),
    body: ({ address, firstName }, shop) => (
        <LinkMail
            button="Account maken"
            firstName={firstName}
            href={onDashboard(address, shop)}
            shop={shop}
            smallPrint={`Deze link werkt ${validityText(STAFF_INVITE_MINUTES)}. Na je wachtwoord stel je nog een tweede stap in, bijvoorbeeld met een app op je telefoon.`}
            text={`Je bent uitgenodigd voor het dashboard van ${shop.name}.`}
            title="Welkom bij het team"
        />
    ),
    isStillUseful: untilExpired,
});
