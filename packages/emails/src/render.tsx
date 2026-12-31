import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import { renderMail as renderContent } from './base/render-mail.ts';
import type { MailMessage, ShopDetails } from './define.ts';
import type { ShopOrder } from './lib/values.ts';

const ORDER_TABLE = {
    format: 'dataTable',
    options: { uppercaseHeaderCells: false },
    selector: 'table[aria-label]',
};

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
    staffOrder?: ShopOrder,
): Promise<RenderedMail> {
    const { subject, body, headers } = message.write(
        values,
        shop,
        locale,
        staffOrder,
    );
    return { subject, headers, ...(await renderContent(body, [ORDER_TABLE])) };
}
