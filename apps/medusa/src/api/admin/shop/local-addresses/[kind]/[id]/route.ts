import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { AddressKind } from '@minomarkt/shared/values/catalogue';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readInput } from '~/api/read-input';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    type LocalAddressesForOwner,
    readLocalAddresses,
} from '~/workflows/catalogue/read/read-local-addresses';
import {
    LocalAddressesBody,
    type SavedLocalAddresses,
    startSavingLocalAddresses,
} from '~/workflows/catalogue/save-local-addresses';

const Place = z.object({ id: Id, kind: z.enum(AddressKind) });

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<LocalAddressesForOwner>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    const { id, kind } = readInput(Place, params);
    response.json(await readLocalAddresses(scope, kind, id));
}

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedLocalAddresses>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    const { id, kind } = readInput(Place, params);
    const { addresses } = readInput(LocalAddressesBody, body);
    response.json(
        await startSavingLocalAddresses(scope, person, {
            addresses,
            kind,
            thingId: id,
        }),
    );
}
