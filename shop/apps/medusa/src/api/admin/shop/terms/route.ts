import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    type ListedTerm,
    readTermList,
} from '../../../../workflows/catalogue/read/read-terms.ts';
import {
    NewTermBody,
    type SavedTerm,
    startSavingTerm,
} from '../../../../workflows/catalogue/save-term.ts';
import { readInput } from '../../../read-input.ts';

export async function GET(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ terms: ListedTerm[] }>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    response.json({ terms: await readTermList(scope) });
}

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedTerm>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    const { kind, ...wanted } = readInput(NewTermBody, body);
    response.json(
        await startSavingTerm(scope, person, {
            target: { kind, termId: null },
            wanted,
        }),
    );
}
