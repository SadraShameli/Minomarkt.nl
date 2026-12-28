import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import type { HttpTypes } from '@medusajs/framework/types';
import { ProductStatus } from '@medusajs/framework/utils';
import {
    DELETE as deleteProduct,
    POST as updateProduct,
} from '@medusajs/medusa/api/admin/products/[id]/route';
import type { AdminUpdateProductType } from '@medusajs/medusa/api/admin/products/validators';
import { Id } from '@minomarkt/shared/shapes/basics';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { writeLog } from '~/modules/staff/access/log';
import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    forgetPlannedMoment,
    requireChangeableProduct,
    requireRemovableProduct,
    withSentence,
} from '~/workflows/catalogue/product-guard';
import { asStaff, CatalogueWork } from '~/workflows/catalogue/staff-work';

async function carryOut(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    work: CatalogueWork,
    fields: string[],
    run: (productId: string) => Promise<void>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    const subject = Id.parse(params.id);
    await withSentence(() =>
        asStaff(
            scope,
            person,
            { action: StaffAction.CatalogueEdit, subject },
            async ({ actor, channel, key }) => {
                await run(subject);
                await writeLog(scope, {
                    action: StaffAction.CatalogueEdit,
                    channel,
                    details: { fields, work },
                    key,
                    person: actor,
                    result: ActionResult.Done,
                    subject,
                });
            },
        ),
    );
}

export async function POST(
    request: AuthenticatedMedusaRequest<
        AdminUpdateProductType & HttpTypes.AdminUpdateProduct
    >,
    response: MedusaResponse<HttpTypes.AdminProductResponse>,
): Promise<void> {
    const change = request.validatedBody;
    await carryOut(
        request,
        CatalogueWork.ChangeProduct,
        Object.keys(change),
        async (productId) => {
            await requireChangeableProduct(request.scope, productId, change);
            const bringBack =
                change.status === ProductStatus.PUBLISHED
                    ? await forgetPlannedMoment(request.scope, productId)
                    : null;
            try {
                await updateProduct(request, response);
            } catch (error) {
                await bringBack?.();
                throw error;
            }
        },
    );
}

export async function DELETE(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<HttpTypes.AdminProductDeleteResponse>,
): Promise<void> {
    await carryOut(
        request,
        CatalogueWork.RemoveProduct,
        [],
        async (productId) => {
            await requireRemovableProduct(request.scope, productId);
            await deleteProduct(request, response);
        },
    );
}
