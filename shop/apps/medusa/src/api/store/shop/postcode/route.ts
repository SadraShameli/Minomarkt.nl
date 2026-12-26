import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
    type FoundAddress,
    PostcodeQuestion,
} from '@minomarkt/shared/shapes/addresses';

import { findAddress } from '../../../../lib/postcode/client.ts';
import { readInput } from '../../../read-input.ts';

export async function GET(
    { query, scope }: MedusaRequest,
    response: MedusaResponse<FoundAddress>,
): Promise<void> {
    const question = readInput(PostcodeQuestion, query);
    response
        .set('cache-control', 'no-store')
        .json(await findAddress(scope, question));
}
