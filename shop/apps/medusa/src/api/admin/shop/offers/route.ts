import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    NewOfferBody,
    OffersQuestion,
    readOffers,
    startMakingOffer,
} from '../../../../workflows/catalogue/offer-overview.ts';
import type { OfferForOwner } from '../../../../workflows/catalogue/offer-shapes.ts';
import { readInput } from '../../../read-input.ts';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ offers: OfferForOwner[] }>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    const question = readInput(OffersQuestion, query);
    response.json({ offers: await readOffers(scope, question) });
}

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OfferForOwner>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await startMakingOffer(scope, person, readInput(NewOfferBody, body)),
    );
}
