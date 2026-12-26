import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { SetupWork } from '../../../../../telegram/setup.ts';
import {
    telegramSetup,
    type TelegramSetupResult,
} from '../../../../../workflows/telegram/telegram-setup.ts';

export async function POST(
    { auth_context: auth, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<TelegramSetupResult>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.TelegramConnect);
    const { result } = await telegramSetup(scope).run({
        input: { person, work: SetupWork.Connection },
    });
    response.json(result);
}
