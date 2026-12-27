import {
    STAFF_INVITE_MINUTES,
    validityText,
} from '@minomarkt/shared/link-validity';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { LinkMail } from '@minomarkt/emails/layout/link-mail';
import { onDashboard } from '@minomarkt/emails/lib/addresses';
import { withShopName } from '@minomarkt/emails/lib/subject';
import { untilExpired } from '@minomarkt/emails/lib/useful';
import { PersonalLinkValues } from '@minomarkt/emails/lib/values';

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
