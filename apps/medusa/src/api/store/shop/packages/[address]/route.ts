import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { PackagePage } from '@minomarkt/shared/shapes/catalogue';

import { readDraftId } from '~/api/read-draft';
import { languageOf } from '~/api/store/shop/visitor';
import { throwProblem } from '~/lib/problem';
import { readPackage } from '~/workflows/menu/read-dish';

export async function GET(
    request: MedusaRequest,
    response: MedusaResponse<PackagePage>,
): Promise<void> {
    const address = Id.safeParse(request.params.address);
    const page = address.success
        ? await readPackage(
              request.scope,
              address.data,
              readDraftId(request, response),
              languageOf(request),
          )
        : null;
    response.json(page ?? throwProblem(ProblemCode.NotFound, {}));
}
