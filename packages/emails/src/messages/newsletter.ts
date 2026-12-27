import type { ShopDetails } from '@minomarkt/emails/define';
import { defineLinkMail, NOT_ASKED } from '@minomarkt/emails/layout/link-mail';
import { always } from '@minomarkt/emails/lib/useful';
import { renderMail } from '@minomarkt/emails/render';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import * as z from 'zod';

const NAME = 'Mino nieuwsbrief bevestigen';
const CONFIRM_LINK_OF_BREVO = '{{ params.DOIurl }}';
const DOUBLE_SIGN_UP_TAG = 'optin';

export const newsletterConfirm = defineLinkMail({
    kind: MessageKind.NewsletterConfirm,
    label: 'Nieuwsbrief: aanmelding bevestigen',
    values: z.object({ link: z.string().min(1) }),
    subject: () => 'Bevestig je aanmelding voor onze nieuwsbrief',
    content: ({ link }) => ({
        button: 'Ja, meld me aan',
        href: link,
        smallPrint: NOT_ASKED,
        text: 'Leuk dat je onze nieuwsbrief wilt ontvangen! Klik op de knop om je aanmelding te bevestigen.',
        title: 'Nog één klik',
    }),
    isStillUseful: always,
});

export interface NewsletterTemplate {
    html: string;
    name: string;
    sender: { email: string; name: string };
    subject: string;
    tag: string;
}

export async function newsletterTemplate(
    shop: ShopDetails,
): Promise<NewsletterTemplate> {
    const { html, subject } = await renderMail(
        newsletterConfirm,
        { link: CONFIRM_LINK_OF_BREVO },
        shop,
    );
    const domain = new URL(shop.siteUrl).hostname.replace(/^www\./, '');

    return {
        html,
        name: NAME,
        sender: { email: `nieuwsbrief@${domain}`, name: shop.name },
        subject,
        tag: DOUBLE_SIGN_UP_TAG,
    };
}
