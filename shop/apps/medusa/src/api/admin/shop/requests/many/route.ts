import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    askToHandle,
    handleConfirmed,
    type HandledRequests,
    HandleManyBody,
} from '../../../../../workflows/requests/handle-request.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<HandledRequests>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.RequestHandle);
    const asked = readBody(HandleManyBody, body);
    response.json(
        'confirmation' in asked
            ? await handleConfirmed(
                  scope,
                  person,
                  Channel.Dashboard,
                  asked.confirmation,
                  null,
              )
            : await askToHandle(scope, person, {
                  ...asked,
                  assignTo: null,
                  isMany: true,
              }),
    );
}
