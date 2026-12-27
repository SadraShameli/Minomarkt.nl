import { render, toPlainText } from 'react-email';

import type { MailMessage, ShopDetails } from './define.ts';

const DISHES_ON_LINES = [
    { selector: 'table[aria-label]', format: 'dataTable' },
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
): Promise<RenderedMail> {
    const { subject, body, headers } = message.write(values, shop);
    const html = await render(body);
    const text = toPlainText(html, { selectors: DISHES_ON_LINES });

    return { subject, html, text, headers };
}
