import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/answers';
import { SearchWordInput } from '@minomarkt/shared/shapes/search';

import { countSearchWord } from '../../../../../workflows/search/count-search-word.ts';

const RECEIVED: Received = { received: true };

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<Received>,
): Promise<void> {
    const input = SearchWordInput.safeParse(body);
    if (input.success) {
        await countSearchWord(scope, input.data);
    }
    response.set('cache-control', 'no-store').json(RECEIVED);
}
