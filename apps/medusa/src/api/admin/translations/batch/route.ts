import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type {
    BatchMethodRequest,
    HttpTypes,
} from '@medusajs/framework/types';
import { POST as saveTranslations } from '@medusajs/medusa/api/admin/translations/batch/route';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { writeLog } from '~/modules/staff/access/log';
import { requireStaff } from '~/modules/staff/access/require-staff';
import { asStaff, CatalogueWork } from '~/workflows/catalogue/staff-work';

export async function POST(
    request: AuthenticatedMedusaRequest<
        BatchMethodRequest<
            HttpTypes.AdminCreateTranslation,
            HttpTypes.AdminUpdateTranslation
        >
    >,
    response: MedusaResponse<HttpTypes.AdminTranslationsBatchResponse>,
): Promise<void> {
    const { auth_context: auth, scope } = request;
    const action = StaffAction.CatalogueEdit;
    const person = await requireStaff(scope, auth, action);
    await asStaff(
        scope,
        person,
        { action, subject: null },
        async ({ actor, channel, key }) => {
            await saveTranslations(request, response);
            await writeLog(scope, {
                action,
                channel,
                details: { work: CatalogueWork.SaveTranslations },
                key,
                person: actor,
                result: ActionResult.Done,
                subject: null,
            });
        },
    );
}
