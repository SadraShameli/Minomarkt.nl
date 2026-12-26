import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import {
    addToCartWorkflow,
    updateLineItemInCartWorkflow,
} from '@medusajs/medusa/core-flows';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import {
    CHECKED_LINES,
    checkNewCart,
    requireCheckedLines,
    requireSameRegion,
} from '../../../src/workflows/hooks/cart-lines.ts';

const NETHERLANDS = { currency_code: 'eur', countries: [{ iso_2: 'nl' }] };
const REGION = { id: 'reg_nl', currency_code: 'eur' };

async function codeOf(work: () => unknown): Promise<string | undefined> {
    try {
        await work();
    } catch (error) {
        return readProblem(error)?.code;
    }
    return undefined;
}

function makeScope(region: unknown = NETHERLANDS): MedusaContainer {
    const scope = createMedusaContainer();
    scope.register(
        ContainerRegistrationKeys.QUERY,
        asValue({ graph: async () => ({ data: [region] }) }),
    );
    return scope;
}

describe('a line in a cart', () => {
    it('passes with the marker of our own checks', () => {
        expect(() => {
            requireCheckedLines({ ...CHECKED_LINES, other: 1 });
        }).not.toThrow();
    });

    it.each([
        undefined,
        null,
        {},
        { shop_checked_lines: 'true' },
        { shop_checked_lines: false },
    ])('is refused with %j', async (additionalData) => {
        await expect(
            codeOf(() => {
                requireCheckedLines(additionalData);
            }),
        ).resolves.toBe(ProblemCode.NotAllowed);
    });
});

describe("Medusa's own workflows for a line", () => {
    const createLines = vi.fn();
    const updateLines = vi.fn();
    let scope: MedusaContainer;

    beforeEach(() => {
        createLines.mockReset();
        updateLines.mockReset();
        const cart = { id: 'cart_1', items: [{ id: 'line_1' }] };
        scope = createMedusaContainer();
        scope.register({
            [ContainerRegistrationKeys.QUERY]: asValue({
                graph: async () => ({ data: cart }),
            }),
            [Modules.LOCKING]: asValue({
                acquire: async () => {},
                release: async () => true,
            }),
            [Modules.CART]: asValue({
                addLineItems: createLines,
                updateLineItems: updateLines,
            }),
        });
    });

    it('add nothing without our checks', async () => {
        const code = await codeOf(() =>
            addToCartWorkflow(scope).run({
                input: {
                    cart_id: 'cart_1',
                    items: [{ variant_id: 'variant_1', quantity: 1 }],
                },
            }),
        );
        expect(code).toBe(ProblemCode.NotAllowed);
        expect(createLines).not.toHaveBeenCalled();
    });

    it('change nothing without our checks', async () => {
        const code = await codeOf(() =>
            updateLineItemInCartWorkflow(scope).run({
                input: {
                    cart_id: 'cart_1',
                    item_id: 'line_1',
                    update: { quantity: 9 },
                },
            }),
        );
        expect(code).toBe(ProblemCode.NotAllowed);
        expect(updateLines).not.toHaveBeenCalled();
    });
});

describe('a change of a cart', () => {
    it('keeps its region and currency', () => {
        expect(() => {
            requireSameRegion({
                input: { region_id: 'reg_nl', currency_code: 'eur' },
                cart: { region: REGION },
            });
        }).not.toThrow();
    });

    it.each([
        ['another region', { region_id: 'reg_be', currency_code: 'eur' }],
        ['another currency', { region_id: 'reg_nl', currency_code: 'usd' }],
    ])('is refused with %s', async (_name, input) => {
        await expect(
            codeOf(() => {
                requireSameRegion({ input, cart: { region: REGION } });
            }),
        ).resolves.toBe(ProblemCode.NotAllowed);
    });
});

describe('a new cart', () => {
    const cart = { region_id: 'reg_nl' };

    it('passes in the region of the shop', async () => {
        await expect(
            checkNewCart(makeScope(), { ...cart, items: [], promo_codes: [] }),
        ).resolves.toBeUndefined();
    });

    it('takes lines only with the marker', async () => {
        const withLine = { ...cart, items: [{ variant_id: 'variant_1' }] };
        await expect(
            codeOf(() => checkNewCart(makeScope(), withLine)),
        ).resolves.toBe(ProblemCode.NotAllowed);
        await expect(
            checkNewCart(makeScope(), {
                ...withLine,
                additional_data: CHECKED_LINES,
            }),
        ).resolves.toBeUndefined();
    });

    it('is refused with a coupon code', async () => {
        await expect(
            codeOf(() =>
                checkNewCart(makeScope(), {
                    ...cart,
                    additional_data: CHECKED_LINES,
                    promo_codes: ['INVENTED'],
                }),
            ),
        ).resolves.toBe(ProblemCode.NotAllowed);
    });

    it.each([
        ['another country', { ...NETHERLANDS, countries: [{ iso_2: 'be' }] }],
        [
            'more countries',
            { ...NETHERLANDS, countries: [{ iso_2: 'nl' }, { iso_2: 'be' }] },
        ],
        ['another currency', { ...NETHERLANDS, currency_code: 'usd' }],
        ['no region', undefined],
    ])('is refused with %s', async (_name, region) => {
        await expect(
            codeOf(() => checkNewCart(makeScope(region ?? null), cart)),
        ).resolves.toBe(ProblemCode.NotAllowed);
    });
});
