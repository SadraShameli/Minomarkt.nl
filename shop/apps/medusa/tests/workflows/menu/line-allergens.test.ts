import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
} from '@medusajs/framework/utils';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { beforeEach, expect, it, vi } from 'vitest';

import { DISH_MODULE } from '../../../src/modules/dish/index.ts';
import { lineAllergens } from '../../../src/workflows/menu/line-allergens.ts';

const TERMS_OF = {
    choice: { garlic: ['milk'], plain: [] },
    product: { new: [], pizza: ['cheese', 'gluten'] },
} as const satisfies Record<string, Record<string, readonly string[]>>;

const service = { listDishDetails: vi.fn(), listDishTerms: vi.fn() };

let scope: MedusaContainer;

function graph({
    entity,
    filters,
}: {
    entity: keyof typeof TERMS_OF;
    filters: { id: string[] };
}) {
    const data = Object.entries(TERMS_OF[entity])
        .filter(([id]) => filters.id.includes(id))
        .map(([id, terms]) => ({
            dish_terms: terms.map((term) => ({ id: term })),
            id,
        }));
    return Promise.resolve({ data });
}

function line(
    dishId: string | null,
    ...choiceIds: (string | null)[]
): Pick<OrderLine, 'choices' | 'dishId'> {
    return {
        choices: choiceIds.map((choiceId) => ({
            choiceId,
            groupId: 'sauce',
            groupTitle: 'Saus',
            label: 'Verzonnen saus',
            priceCents: 0,
        })),
        dishId,
    };
}

async function read(...lines: ReturnType<typeof line>[]) {
    const answers = await lineAllergens(scope, lines);
    return answers.map(({ allergens, allergensChecked }) => [
        allergens.map(({ id }) => id),
        allergensChecked,
    ]);
}

beforeEach(() => {
    vi.resetAllMocks();
    scope = createMedusaContainer();
    scope.register(DISH_MODULE, asValue(service));
    scope.register(ContainerRegistrationKeys.QUERY, asValue({ graph }));
    service.listDishTerms.mockResolvedValue(
        ['gluten', 'milk'].map((id, position) => ({
            address: id,
            description: null,
            drawing: null,
            id,
            kind: TermKind.Allergen,
            name: id,
            position,
        })),
    );
    service.listDishDetails.mockResolvedValue([
        { allergens_checked_at: new Date(), product_id: 'pizza' },
        { allergens_checked_at: null, product_id: 'new' },
    ]);
});

it('joins dish and choices per line, in the order of the lines', async () => {
    await expect(
        read(line('pizza', 'garlic'), line('pizza', 'plain')),
    ).resolves.toEqual([
        [['gluten', 'milk'], true],
        [['gluten'], true],
    ]);
});

it('says when nobody checked the dish', async () => {
    await expect(read(line('new', 'garlic'))).resolves.toEqual([
        [['milk'], false],
    ]);
});

it.each([
    ['dish', line('gone')],
    ['dish of the old shop', line(null)],
])('never calls a %s that is unknown checked', async (_, unknown) => {
    await expect(read(unknown)).resolves.toEqual([[[], false]]);
});

it.each(['gone', null])('nor a line with the choice %s', async (choiceId) => {
    await expect(read(line('pizza', choiceId))).resolves.toEqual([
        [['gluten'], false],
    ]);
});
