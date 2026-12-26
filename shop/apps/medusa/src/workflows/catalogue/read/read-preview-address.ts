import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';

import { readEnvironment } from '../../../environment.ts';
import { throwProblem } from '../../../lib/problem.ts';
import { makePreviewCode } from '../preview-code.ts';
import { readSubjects } from '../subjects.ts';

const PREVIEW_PATH = '/voorbeeld/';

export interface PreviewAddress {
    readonly address: string;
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
