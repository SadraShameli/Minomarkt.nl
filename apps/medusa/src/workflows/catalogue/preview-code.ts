import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { addMinutes } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id, Moment } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

import { readEnvironment } from '~/environment';
import { throwProblem } from '~/lib/problem';
import { decryptText, encryptText } from '~/modules/system/settings/cipher';

import { readSubjects } from './subjects.ts';

const MINUTES_VALID = 60;
const PREVIEW_PATH = '/voorbeeld/';
const PURPOSE = 'preview';

const Preview = z.object({
    productId: Id,
    purpose: z.literal(PURPOSE),
    until: Moment,
});

export interface PreviewAddress {
    readonly address: string;
}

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

export async function readPreviewAddress(
    scope: MedusaContainer,
    productId: string,
): Promise<PreviewAddress> {
    const [found] = await readSubjects(scope, [productId]);
    if (!found) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const { handle } = await scope
        .resolve(Modules.PRODUCT)
        .retrieveProduct(productId, { select: ['id', 'handle'] });
    const address = new URL(PREVIEW_PATH, readEnvironment().SITE_ADDRESS);
    address.searchParams.set('address', handle);
    address.searchParams.set('code', makePreviewCode(productId));
    address.searchParams.set('kind', found.subject);
    return { address: address.href };
}
