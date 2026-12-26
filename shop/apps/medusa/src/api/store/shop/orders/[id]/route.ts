import type {
    AuthenticatedMedusaRequest,
    MedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { z } from 'zod';

import { readOrderView } from '../../../../../workflows/checkout/read-order-view.ts';

type VisitorRequest = MedusaRequest &
    Partial<Pick<AuthenticatedMedusaRequest, 'auth_context'>>;

const Question = z.object({ key: z.string().catch('') });

export async function GET(
    { auth_context, params, query, scope }: VisitorRequest,
    response: MedusaResponse<OrderView>,
): Promise<void> {
    response.set('cache-control', 'no-store').json(
        await readOrderView(scope, {
            auth: auth_context,
            key: Question.parse(query).key || null,
            number: params.id ?? '',
        }),
    );
}
