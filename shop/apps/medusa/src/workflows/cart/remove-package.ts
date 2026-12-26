import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { RemovePackageInput } from '@minomarkt/shared/shapes/cart';

import { changeCartOnce } from './change-cart.ts';
import { equalCopies } from './package-lines.ts';
import { readOpenCart } from './read-cart.ts';
import { removingLines } from './remove-line.ts';

const planRemovedPackage = createStep(
    'plan-removed-package',
    async ({ cartId, packageKey }: RemovePackageInput, { container }) => {
        const cart = await readOpenCart(container, cartId);
        const lines = equalCopies(cart, packageKey).flatMap(
            (copy) => copy.lines,
        );
        return new StepResponse(removingLines(cart, packageKey, lines));
    },
);

export const removePackage = createWorkflow(
    'remove-package',
    (input: WorkflowData<RemovePackageInput>) => {
        const removedKey = changeCartOnce(input, () =>
            planRemovedPackage(input),
        );
        return new WorkflowResponse({ removedKey });
    },
);
