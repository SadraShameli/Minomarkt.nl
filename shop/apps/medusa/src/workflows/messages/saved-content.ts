import { ShopDetails } from '@minomarkt/emails';
import { z } from 'zod';

import {
    decryptText,
    encryptText,
} from '../../modules/system/settings/cipher.ts';

const SavedContent = z.object({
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
