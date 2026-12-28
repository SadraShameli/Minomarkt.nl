import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, expect, it, vi } from 'vitest';

import { GET } from '~/api/store/shop/menu/now/route';
import { readProblem } from '~/lib/problem';

const { readMenuNow } = vi.hoisted(() => ({ readMenuNow: vi.fn() }));

vi.mock('~/workflows/menu/read-menu-now', () => ({ readMenuNow }));

const NOW = { dishes: [], packages: [] };
const scope = {};
const response = { json: vi.fn(), set: vi.fn() };

function ask(query: object) {
    return GET(
        { query, scope } as unknown as MedusaRequest,
        response as unknown as MedusaResponse,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    response.set.mockReturnValue(response);
    readMenuNow.mockResolvedValue(NOW);
});

it('asks for the ids between the commas and is never kept', async () => {
    await ask({ ids: 'prod_1,prod_2' });
    expect(readMenuNow).toHaveBeenCalledExactlyOnceWith(scope, {
        ids: ['prod_1', 'prod_2'],
    });
    expect(response.set).toHaveBeenCalledWith('cache-control', 'no-store');
    expect(response.json).toHaveBeenCalledWith(NOW);
});

it.each([{}, { ids: '' }, { ids: ['prod_1'] }])(
    'refuses %j',
    async (query) => {
        const problem = await ask(query).catch(readProblem);
        expect(problem).toMatchObject({ code: ProblemCode.DetailsMissing });
        expect(readMenuNow).not.toHaveBeenCalled();
    },
);
