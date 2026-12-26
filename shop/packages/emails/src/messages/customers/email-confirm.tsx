import * as z from 'zod';

import { LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { LinkMail, NOT_ASKED } from '../../layout/link-mail.tsx';
import { onSite } from '../../lib/addresses.ts';
import { withShopName } from '../../lib/subject.ts';
import { untilExpired } from '../../lib/useful.ts';
import { PersonalLinkValues } from '../../lib/values.ts';

export const emailConfirm = defineMessage({
    kind: MessageKind.EmailConfirm,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'E-mailadres bevestigen',
    startsOn: true,
    values: PersonalLinkValues.extend({
        email: z.email().max(LONGEST_EMAIL),
    }),
    subject: (_, shop) => withShopName('Bevestig je e-mailadres', shop),
    body: ({ address, email, firstName }, shop) => (
        <LinkMail
            button="E-mailadres bevestigen"
            firstName={firstName}
            href={onSite(address, shop)}
            shop={shop}
            smallPrint={NOT_ASKED}
            text={`Zodra je bevestigt dat ${email} jouw e-mailadres is, koppelen we eerdere bestellingen aan je account.`}
            title="Bevestig je e-mailadres"
        />
    ),
    isStillUseful: untilExpired,
});
