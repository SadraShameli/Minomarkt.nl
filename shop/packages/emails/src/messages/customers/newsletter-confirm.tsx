import * as z from 'zod';

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '../../define.ts';
import { LinkMail, NOT_ASKED } from '../../layout/link-mail.tsx';
import { withShopName } from '../../lib/subject.ts';
import { always } from '../../lib/useful.ts';

export const newsletterConfirm = defineMessage({
    kind: MessageKind.NewsletterConfirm,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuwsbrief: aanmelding bevestigen',
    startsOn: true,
    values: z.object({ link: z.string().min(1) }),
    subject: (_, shop) => withShopName('Bevestig je aanmelding', shop),
    body: ({ link }, shop) => (
        <LinkMail
            button="Ja, meld me aan"
            href={link}
            shop={shop}
            smallPrint={NOT_ASKED}
            text="Leuk dat je onze nieuwsbrief wilt ontvangen! Klik op de knop om je aanmelding te bevestigen."
            title="Bevestig je aanmelding"
        />
    ),
    isStillUseful: always,
});
