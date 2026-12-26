import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import type { DishPriceHistory } from '../../../../workflows/catalogue/offer-shapes.ts';
import {
    PriceHistoryQuestion,
    readPriceHistory,
} from '../../../../workflows/catalogue/read/read-price-history.ts';
import { readInput } from '../../../read-input.ts';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ dishes: DishPriceHistory[] }>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    const { list } = readInput(PriceHistoryQuestion, query);
    response.json({ dishes: await readPriceHistory(scope, list) });
}
