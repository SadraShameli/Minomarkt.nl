import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { ChangePackageInput } from '@minomarkt/shared/shapes/cart';

import {
    addingLines,
    changeCartOnce,
    changeOf,
    nextPosition,
    REFRESH,
} from './change-cart.ts';
import { requireLines } from './check-line.ts';
import {
    answersOfCopy,
    equalCopies,
    linesOfCopy,
    newCopyKey,
    type PackageCopy,
    readPackageForSale,
} from './package-lines.ts';
import { readOpenCart } from './read-cart.ts';

function lineIdsOf(copies: readonly PackageCopy[]): string[] {
    return copies.flatMap(({ lines }) => lines.map(({ id }) => id));
}

const planChangedPackage = createStep(
    'plan-changed-package',
    async (
        { cartId, items, packageKey, pieces: asked }: ChangePackageInput,
        { container },
    ) => {
        const cart = await readOpenCart(container, cartId);
        const copies = equalCopies(cart, packageKey);
        const [first] = copies;
        const pieces = asked ?? copies.length;
        const answer = first.key;
        if (items === undefined && pieces <= copies.length) {
            return new StepResponse(
                changeOf(cartId, {
                    answer,
                    refresh: REFRESH,
                    removedIds: lineIdsOf(copies.slice(pieces)),
                }),
            );
        }
        const forSale = await readPackageForSale(
            container,
            first.lines[0]?.package.packageId ?? '',
        );
        const replaced = items === undefined ? [] : copies;
        const keys = Array.from(
            { length: pieces - copies.length + replaced.length },
            (_, index) => replaced[index]?.key ?? newCopyKey(),
        );
        const removedIds = lineIdsOf(replaced);
        const lines = await requireLines(
            container,
            cart,
            keys.flatMap((key) =>
                linesOfCopy(forSale, items ?? answersOfCopy(first), key),
            ),
            removedIds,
        );
        const freed = replaced.flatMap((copy) =>
            copy.lines.map(({ position }) => position),
        );
        const position = nextPosition(cart);
        return new StepResponse(
            changeOf(cartId, {
                ...addingLines(
                    cart,
                    lines,
                    (index) => freed[index] ?? position + index,
                ),
                answer,
                removedIds,
            }),
        );
    },
);

export const changePackage = createWorkflow(
    'change-package',
    (input: WorkflowData<ChangePackageInput>) => {
        const packageKey = changeCartOnce(input, () =>
            planChangedPackage(input),
        );
        return new WorkflowResponse({ packageKey });
    },
);
