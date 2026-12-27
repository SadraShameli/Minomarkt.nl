import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { render, toPlainText } from 'react-email';

import type { MailMessage, ShopDetails } from './define.ts';

const AS_WRITTEN = { options: { uppercase: false } };
const SELECTORS = [
    { selector: 'table[aria-label]', format: 'dataTable' },
    { selector: 'h1', ...AS_WRITTEN },
    { selector: 'h2', ...AS_WRITTEN },
    { selector: 'h3', ...AS_WRITTEN },
];

export interface RenderedMail {
    subject: string;
    html: string;
    text: string;
    headers: Record<string, string>;
}

export async function renderMail(
    message: MailMessage,
    values: unknown,
    shop: ShopDetails,
    locale: Locale = DEFAULT_LOCALE,
): Promise<RenderedMail> {
    const { subject, body, headers } = message.write(values, shop, locale);
    const html = await render(body);
    const text = toPlainText(html, { selectors: SELECTORS });

    return { subject, html, text, headers };
}
