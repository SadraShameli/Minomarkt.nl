import { ShopDetails } from '@minomarkt/emails';
import { StoredLocale } from '@minomarkt/shared/shapes/locale';
import { z } from 'zod';

import { decryptText, encryptText } from '~/modules/system/settings/cipher';

const SavedContent = z.object({
    checkMailLimit: z.boolean().default(false),
    language: StoredLocale,
    mayBeSent: z.boolean().default(false),
    shop: ShopDetails,
    sms: z
        .object({
            phone: z.string().nullable(),
            values: z.unknown().optional(),
        })
        .nullable(),
    values: z.unknown().optional(),
});

export type SavedContent = z.infer<typeof SavedContent>;

export function sealContent(content: z.input<typeof SavedContent>): string {
    return encryptText(JSON.stringify(content));
}

export function openContent(stored: string): SavedContent {
    return SavedContent.parse(JSON.parse(decryptText(stored)));
}
