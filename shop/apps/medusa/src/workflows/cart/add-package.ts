import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { AddPackageInput } from '@minomarkt/shared/shapes/cart';

import { takeTurns } from '~/lib/do-each';
import {
    addingLines,
    changeCartOnce,
    changeOf,
    nextPosition,
} from './change-cart.ts';
import { requireLines } from './check-line.ts';
import {
    linesOfCopy,
    newCopyKey,
    readPackageForSale,
} from './package-lines.ts';
import { readOpenCart } from './read-cart.ts';

const planAddedPackage = createStep(
    'plan-added-package',
    async (
        { cartId, items, packageId, pieces }: AddPackageInput,
        { container },
    ) => {
        const turn = takeTurns();
        const [cart, forSale] = await Promise.all([
            readOpenCart(container, cartId, turn),
            readPackageForSale(container, packageId, turn),
        ]);
        const keys = Array.from({ length: pieces }, newCopyKey);
        const lines = await requireLines(
            container,
            cart,
            keys.flatMap((key) => linesOfCopy(forSale, items, key)),
        );
        const position = nextPosition(cart);
        return new StepResponse(
            changeOf(cartId, {
                ...addingLines(cart, lines, (index) => position + index),
                answer: keys[0] ?? null,
            }),
        );
    },
);

export const addPackage = createWorkflow(
    'add-package',
    (input: WorkflowData<AddPackageInput>) => {
        const packageKey = changeCartOnce(input, () =>
            planAddedPackage(input),
        );
        return new WorkflowResponse({ packageKey });
    },
);
