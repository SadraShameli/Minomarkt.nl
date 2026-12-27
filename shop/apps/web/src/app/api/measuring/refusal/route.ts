import { isProblem } from '@minomarkt/shared/shapes/answers';
import {
    MEASURING_REFUSAL,
    VisitorNumber,
} from '@minomarkt/shared/shapes/refusals';
import * as z from 'zod';

import { sendRefusal } from '~/server/shop';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';

const Status = { NoContent: 204, NotGood: 400 } as const;

const Refusal = z.object({ clientId: VisitorNumber });

export async function POST(request: Request): Promise<Response> {
    const body: unknown = await request.json().catch(() => null);
    const refusal = Refusal.safeParse(body);
    if (!refusal.success) {
        return new Response(null, {
            headers: NEVER_KEPT,
            status: Status.NotGood,
        });
    }
    const { clientId } = refusal.data;
    const answer = await sendRefusal({ clientId, kind: MEASURING_REFUSAL });
    return isProblem(answer)
        ? refuse(answer)
        : new Response(null, {
              headers: NEVER_KEPT,
              status: Status.NoContent,
          });
}
