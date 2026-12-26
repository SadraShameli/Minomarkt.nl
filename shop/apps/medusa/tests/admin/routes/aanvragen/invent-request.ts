import type { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';

import { possibleActions } from '../../../../src/workflows/requests/request-views.ts';

export function inventRequest(
    changes: Partial<RequestForStaff> = {},
): RequestForStaff {
    const request: RequestForStaff = {
        answers: [{ label: 'Bericht', value: 'a'.repeat(120) }],
        assignedTo: null,
        box: RequestBox.Active,
        closedAt: null,
        email: 'gast@example.test',
        form: FormKind.Contact,
        history: [],
        id: 'formreq_1',
        name: 'Verzonnen Gast',
        page: '/contact/',
        phone: null,
        possibleActions: [],
        read: false,
        revision: 3,
        sentAt: '2027-01-09T12:00:00.000Z',
        signup: null,
        ...changes,
    };
    return {
        ...request,
        possibleActions: possibleActions({
            assigned_to: request.assignedTo?.id ?? null,
            box: request.box,
            closed_at: request.closedAt,
            read: request.read,
        }),
    };
}
