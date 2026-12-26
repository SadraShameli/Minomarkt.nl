import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';

export interface NewOptionValues {
    readonly optionId: string;
    readonly productId: string;
    readonly values: readonly string[];
}

interface OptionValue {
    readonly id: string;
    readonly value: string;
}

async function readValues(
    scope: MedusaContainer,
    optionId: string,
): Promise<readonly OptionValue[]> {
    const option = await scope
        .resolve(Modules.PRODUCT)
        .retrieveProductOption(optionId, { relations: ['values'] });
    return option.values.map(({ id, value }) => ({ id, value }));
}

async function onlySomeValues(
    scope: MedusaContainer,
    { optionId, productId }: NewOptionValues,
): Promise<boolean> {
    const product = await scope
        .resolve(Modules.PRODUCT)
        .retrieveProduct(productId, { relations: ['options.values'] });
    const option = product.options.find(({ id }) => id === optionId);
    return (option?.values.length ?? 0) > 0;
}

async function linkValues(
    scope: MedusaContainer,
    { optionId, productId, values }: NewOptionValues,
    change: 'add' | 'remove',
): Promise<void> {
    const known = await readValues(scope, optionId);
    await scope.resolve(Modules.PRODUCT).updateProductOptionValuesOnProduct([
        {
            [change]: known
                .filter(({ value }) => values.includes(value))
                .map(({ id }) => id),
            product_id: productId,
            product_option_id: optionId,
        },
    ]);
}

async function takeValuesBack(
    scope: MedusaContainer,
    added: NewOptionValues,
    isLinked: boolean,
): Promise<void> {
    if (isLinked) {
        await linkValues(scope, added, 'remove');
    }
    const known = await readValues(scope, added.optionId);
    await scope
        .resolve(Modules.PRODUCT)
        .updateProductOptions(added.optionId, {
            values: known
                .map(({ value }) => value)
                .filter((value) => !added.values.includes(value)),
        });
}

export const addOptionValues = createStep(
    'add-option-values',
    async (input: NewOptionValues, { container }) => {
        const { optionId, productId } = input;
        const known = (await readValues(container, optionId)).map(
            ({ value }) => value,
        );
        const values = input.values.filter((value) => !known.includes(value));
        if (values.length === 0) {
            return new StepResponse(null, null);
        }
        const added = { optionId, productId, values };
        const isLinked = await onlySomeValues(container, added);
        await container
            .resolve(Modules.PRODUCT)
            .updateProductOptions(optionId, { values: [...known, ...values] });
        if (isLinked) {
            try {
                await linkValues(container, added, 'add');
            } catch (error) {
                await takeValuesBack(container, added, false);
                throw error;
            }
        }
        return new StepResponse(null, { added, isLinked });
    },
    async (written, { container }) => {
        if (written) {
            await takeValuesBack(container, written.added, written.isLinked);
        }
    },
);
