import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';

import {
    NoDetails,
    startStaffChange,
} from '~/api/admin/shop/staff/start-change';
import { type StaffAnswer, StaffWork } from '~/workflows/staff/change-staff';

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
