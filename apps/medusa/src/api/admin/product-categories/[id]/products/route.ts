import {
    type AuthenticatedMedusaRequest,
    type MedusaResponse,
    refetchEntity,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '~/modules/staff/access/require-staff';
import { withSentence } from '~/workflows/catalogue/product-guard';
import { setCategoryDishes } from '~/workflows/catalogue/set-category-dishes';
import { runAsStaff } from '~/workflows/catalogue/staff-work';

interface CategoryDishes {
    readonly add?: string[];
    readonly remove?: string[];
}

export async function POST(
    request: AuthenticatedMedusaRequest<CategoryDishes>,
    response: MedusaResponse<{ product_category: unknown }>,
): Promise<void> {
    const { auth_context: auth, params, scope, validatedBody } = request;
    const { add = [], remove = [] } = validatedBody;
    const person = await requireStaff(scope, auth, StaffAction.CatalogueEdit);
    const categoryId = Id.parse(params.id);
    await withSentence(() =>
        runAsStaff(scope, person, { subject: categoryId }, (act) =>
            setCategoryDishes(scope).run({
                input: { ...act, add, categoryId, remove },
            }),
        ),
    );
    const category: unknown = await refetchEntity({
        entity: 'product_category',
        fields: request.queryConfig.fields,
        idOrFilter: categoryId,
        scope,
    });
    response.json({ product_category: category });
}
