import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readInput } from '~/api/read-input';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    PriceHistoryQuestion,
    readPriceHistory,
} from '~/workflows/catalogue/offer-overview';
import type { DishPriceHistory } from '~/workflows/catalogue/offer-shapes';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ dishes: DishPriceHistory[] }>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    const { list } = readInput(PriceHistoryQuestion, query);
    response.json({ dishes: await readPriceHistory(scope, list) });
}
