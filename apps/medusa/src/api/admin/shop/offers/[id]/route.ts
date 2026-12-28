import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readInput } from '~/api/read-input';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    OfferChangeBody,
    startChangingOffer,
    startEndingOffer,
} from '~/workflows/catalogue/offer-overview';
import type { OfferForOwner } from '~/workflows/catalogue/offer-shapes';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OfferForOwner>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await startChangingOffer(
            scope,
            person,
            readInput(Id, params.id),
            readInput(OfferChangeBody, body),
        ),
    );
}

export async function DELETE(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly id: string }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(
        await startEndingOffer(scope, person, readInput(Id, params.id)),
    );
}
