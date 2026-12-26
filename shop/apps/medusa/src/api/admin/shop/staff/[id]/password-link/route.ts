import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import {
    type StaffAnswer,
    StaffWork,
} from '../../../../../../workflows/staff/change-staff.ts';
import { NoDetails, startStaffChange } from '../../start-change.ts';

export function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<StaffAnswer>,
): Promise<void> {
    const about = {
        staffId: request.params.id ?? '',
        work: StaffWork.PasswordLink,
    };
    return startStaffChange(request, response, about, NoDetails, () => about);
}
