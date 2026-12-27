import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
} from '@medusajs/framework/utils';
import type { OrderLine } from '@minomarkt/shared/shapes/order';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { beforeEach, expect, it, vi } from 'vitest';

import { DISH_MODULE } from '~/modules/dish/index';
import { lineAllergens } from '~/workflows/menu/line-allergens';

const TERMS_OF: Readonly<
    Record<'choice' | 'product', Readonly<Record<string, readonly string[]>>>
> = {
    choice: { garlic: ['milk'], plain: [] },
    product: { pizza: ['cheese', 'gluten'] },
};

const service = { listDishTerms: vi.fn() };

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
    return answers.map(({ allergens }) => allergens.map(({ id }) => id));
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
            id,
            kind: TermKind.Allergen,
            name: id,
            position,
        })),
    );
});

it('joins dish and choices per line, in the order of the lines', async () => {
    await expect(
        read(line('pizza', 'garlic'), line('pizza', 'plain')),
    ).resolves.toEqual([['gluten', 'milk'], ['gluten']]);
});

it.each([
    ['dish that is gone', line('gone', 'garlic'), ['milk']],
    ['dish without a link', line(null), []],
    ['choice that is gone', line('pizza', 'gone'), ['gluten']],
    ['choice without a link', line('pizza', null), ['gluten']],
])('leaves out a %s', async (_, unknown, known) => {
    await expect(read(unknown)).resolves.toEqual([known]);
});
