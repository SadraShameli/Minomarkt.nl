import { addMinutes } from '@minomarkt/shared/dates';
import { Id, Moment } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

import {
    decryptText,
    encryptText,
} from '../../modules/system/settings/cipher.ts';

const MINUTES_VALID = 60;
const PURPOSE = 'preview';

const Preview = z.object({
    productId: Id,
    purpose: z.literal(PURPOSE),
    until: Moment,
});

function readPreview(code: string): unknown {
    try {
        return JSON.parse(decryptText(code));
    } catch {
        return null;
    }
}

export function makePreviewCode(productId: string): string {
    return encryptText(
        JSON.stringify({
            productId,
            purpose: PURPOSE,
            until: addMinutes(new Date(), MINUTES_VALID).toISOString(),
        } satisfies z.infer<typeof Preview>),
    );
}

export function checkPreviewCode(code: string): string | null {
    const preview = Preview.safeParse(readPreview(code));
    return preview.success && new Date(preview.data.until) > new Date()
        ? preview.data.productId
        : null;
}
