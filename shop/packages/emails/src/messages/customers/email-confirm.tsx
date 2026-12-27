import * as z from 'zod';

import { LONGEST_EMAIL } from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { Paragraph } from '@minomarkt/emails/layout/blocks';
import { LinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { onSite } from '@minomarkt/emails/lib/addresses';
import { untilExpired } from '@minomarkt/emails/lib/useful';
import { PersonalLinkValues } from '@minomarkt/emails/lib/values';

export const emailConfirm = defineMessage({
    kind: MessageKind.EmailConfirm,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'E-mailadres bevestigen',
    startsOn: true,
    values: PersonalLinkValues.extend({
        email: z.email().max(LONGEST_EMAIL),
    }),
    subject: (_, shop) => `Bevestig je e-mailadres voor ${shop.name}`,
    body: ({ address, email, firstName }, shop) => (
        <LinkMail
            button="E-mailadres bevestigen"
            closing={
                <Paragraph>{NOT_ASKED} Je kunt deze e-mail negeren.</Paragraph>
            }
            firstName={firstName}
            href={onSite(address, shop)}
            shop={shop}
            text={`Zodra je bevestigt dat ${email} jouw e-mailadres is, koppelen we eerdere bestellingen aan je account.`}
            title="Bevestig je e-mailadres"
        />
    ),
    isStillUseful: untilExpired,
});
