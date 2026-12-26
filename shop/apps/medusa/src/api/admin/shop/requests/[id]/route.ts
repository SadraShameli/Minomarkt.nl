import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import {
    actorOf,
    logView,
} from '../../../../../modules/staff/access/log.ts';
import {
    hasRole,
    requireStaff,
} from '../../../../../modules/staff/access/require-staff.ts';
import {
    askToHandle,
    handleConfirmed,
    type HandledRequests,
    HandleOneBody,
} from '../../../../../workflows/requests/handle-request.ts';
import {
    readAssignees,
    readRequest,
} from '../../../../../workflows/requests/read-requests.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

interface OpenedRequest {
    readonly assignees: readonly NamedPerson[];
    readonly request: RequestForStaff;
}

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OpenedRequest>,
): Promise<void> {
    const person = await requireStaff(scope, auth);
    const request = await readRequest(scope, params.id ?? '');
    await logView(scope, {
        channel: Channel.Dashboard,
        person: actorOf(person),
        screen: 'request',
        subject: request.id,
    });
    response.json({
        assignees: hasRole(person, Role.Owner)
            ? await readAssignees(scope)
            : [],
        request,
    });
}

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<HandledRequests>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.RequestHandle);
    const id = params.id ?? '';
    const asked = readBody(HandleOneBody, body);
    response.json(
        'confirmation' in asked
            ? await handleConfirmed(
                  scope,
                  person,
                  Channel.Dashboard,
                  asked.confirmation,
                  id,
              )
            : await askToHandle(scope, person, {
                  action: asked.action,
                  assignTo: 'assignTo' in asked ? asked.assignTo : null,
                  isMany: false,
                  requests: [{ id, revision: asked.revision }],
              }),
    );
}
