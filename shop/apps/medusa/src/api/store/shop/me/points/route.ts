import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import {
    type OwnPoints,
    PointsQuestion,
} from '@minomarkt/shared/shapes/account';

import { readInput } from '~/api/read-input';
import { requireCustomer } from '~/modules/people/access/require-customer';
import { readPoints } from '~/workflows/account/read-points';

export async function GET(
    { auth_context, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OwnPoints>,
): Promise<void> {
    const { customerId } = await requireCustomer(scope, auth_context);
    const question = readInput(PointsQuestion, query);
    response
        .set('cache-control', 'no-store')
        .json(await readPoints(scope, customerId, question));
}
