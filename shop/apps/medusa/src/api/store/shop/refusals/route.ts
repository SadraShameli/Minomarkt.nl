import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { Received } from '@minomarkt/shared/shapes/answers';
import {
    MEASURING_REFUSAL,
    RefusalInput,
} from '@minomarkt/shared/shapes/refusals';

import { refuseMeasuring } from '../../../../workflows/measuring/refuse-measuring.ts';
import { refuseMessages } from '../../../../workflows/review-requests/refuse-messages.ts';
import { readInput } from '../../../read-input.ts';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<Received>,
): Promise<void> {
    const input = readInput(RefusalInput, body);
    if (input.kind === MEASURING_REFUSAL) {
        await refuseMeasuring(scope).run({
            input: { clientId: input.clientId },
        });
    } else {
        await refuseMessages(scope).run({ input });
    }
    response.json({ received: true });
}
