import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../../modules/staff/access/require-staff.ts';
import {
    CorrectionWork,
    CustomerAddressInput,
} from '../../../../../../../workflows/customers/correction-input.ts';
import {
    NothingElse,
    readAct,
} from '../../../../../../../workflows/customers/staff-act.ts';
import {
    type CorrectedCustomer,
    startCorrecting,
} from '../../../../../../../workflows/customers/start-correcting.ts';
import { readBody } from '../../../../../../../workflows/settings/input.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<CorrectedCustomer>,
): Promise<void> {
    const person = await requireStaff(
        scope,
        auth,
        StaffAction.CustomerCorrect,
    );
    const addressId = readBody(Id, params.address);
    response.json(
        await startCorrecting(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(Id, params.id),
            { addressId, works: [CorrectionWork.Address] },
            readAct(CustomerAddressInput, body),
            (address) => ({
                address,
                addressId,
                work: CorrectionWork.Address,
            }),
        ),
    );
}

export async function DELETE(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<CorrectedCustomer>,
): Promise<void> {
    const person = await requireStaff(
        scope,
        auth,
        StaffAction.CustomerCorrect,
    );
    const addressId = readBody(Id, params.address);
    response.json(
        await startCorrecting(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(Id, params.id),
            { addressId, works: [CorrectionWork.RemoveAddress] },
            readAct(NothingElse, body ?? {}),
            () => ({ addressId, work: CorrectionWork.RemoveAddress }),
        ),
    );
}
