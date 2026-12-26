import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { DishPage } from '@minomarkt/shared/shapes/catalogue';

import { throwProblem } from '../../../../../lib/problem.ts';
import { readDish } from '../../../../../workflows/menu/read-dish.ts';
import { readDraftId } from '../../../../read-draft.ts';

export async function GET(
    request: MedusaRequest,
    response: MedusaResponse<DishPage>,
): Promise<void> {
    const address = Id.safeParse(request.params.address);
    const page = address.success
        ? await readDish(
              request.scope,
              address.data,
              readDraftId(request, response),
          )
        : null;
    response.json(page ?? throwProblem(ProblemCode.NotFound, {}));
}
