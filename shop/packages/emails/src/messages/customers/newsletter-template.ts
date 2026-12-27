import type { ShopDetails } from '@minomarkt/emails/define';
import { renderMail } from '@minomarkt/emails/render';

import { newsletterConfirm } from './newsletter-confirm.tsx';

const NAME = 'Mino nieuwsbrief bevestigen';
const CONFIRM_LINK_OF_BREVO = '{{ params.DOIurl }}';
const DOUBLE_SIGN_UP_TAG = 'optin';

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
