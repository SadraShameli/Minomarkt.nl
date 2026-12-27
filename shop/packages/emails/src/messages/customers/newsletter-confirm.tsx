import * as z from 'zod';

import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineMessage, MessageGroup } from '@minomarkt/emails/define';
import { LinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { always } from '@minomarkt/emails/lib/useful';

export const newsletterConfirm = defineMessage({
    kind: MessageKind.NewsletterConfirm,
    channel: MessageChannel.Email,
    group: MessageGroup.Account,
    label: 'Nieuwsbrief: aanmelding bevestigen',
    startsOn: true,
    values: z.object({ link: z.string().min(1) }),
    subject: () => 'Bevestig je aanmelding voor onze nieuwsbrief',
    body: ({ link }, shop) => (
        <LinkMail
            button="Ja, meld me aan"
            href={link}
            shop={shop}
            smallPrint={NOT_ASKED}
            text="Leuk dat je onze nieuwsbrief wilt ontvangen! Klik op de knop om je aanmelding te bevestigen."
            title="Nog één klik"
        />
    ),
    isStillUseful: always,
});
