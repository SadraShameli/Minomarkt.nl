import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    readTerm,
    type TermForOwner,
} from '../../../../../workflows/catalogue/read/read-terms.ts';
import { startRemovingTerm } from '../../../../../workflows/catalogue/remove-term.ts';
import {
    SaveTermBody,
    type SavedTerm,
    startSavingTerm,
} from '../../../../../workflows/catalogue/save-term.ts';
import { readInput } from '../../../../read-input.ts';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<TermForOwner>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json(await readTerm(scope, readInput(Id, params.id)));
}

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedTerm>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    const { state, term } = readInput(SaveTermBody, body);
    response.json(
        await startSavingTerm(scope, person, {
            target: { state, termId: readInput(Id, params.id) },
            wanted: term,
        }),
    );
}

export async function DELETE(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ isRemoved: true }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    await startRemovingTerm(scope, person, readInput(Id, params.id));
    response.json({ isRemoved: true });
}
