import type { ShopDetails } from '@minomarkt/emails/define';
import { defineLinkMail } from '@minomarkt/emails/layout/link-mail';
import { textIn } from '@minomarkt/emails/lib/text-in';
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
    subject: (_values, _shop, locale) =>
        textIn(locale, 'requests')('newsletter.subject'),
    content: ({ link }, _shop, locale) => {
        const t = textIn(locale, 'requests');
        return {
            button: t('newsletter.button'),
            href: link,
            smallPrint: textIn(locale, 'frame')('notAsked'),
            text: t('newsletter.text'),
            title: t('newsletter.title'),
        };
    },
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
