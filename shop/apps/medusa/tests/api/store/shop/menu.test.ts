import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GET as getDish } from '../../../../src/api/store/shop/dishes/[address]/route.ts';
import { GET as getPackage } from '../../../../src/api/store/shop/packages/[address]/route.ts';

const { checkPreviewCode, readDish, readPackage } = vi.hoisted(() => ({
    checkPreviewCode: vi.fn(),
    readDish: vi.fn(),
    readPackage: vi.fn(),
}));

vi.mock('../../../../src/workflows/catalogue/preview-code.ts', () => ({
    checkPreviewCode,
}));
vi.mock('../../../../src/workflows/menu/read-dish.ts', () => ({ readDish }));
vi.mock('../../../../src/workflows/menu/read-package.ts', () => ({
    readPackage,
}));

const PAGE = { invented: true };
const scope = {};

function ask(get: typeof getDish | typeof getPackage, query: object = {}) {
    const response = { json: vi.fn(), set: vi.fn() };
    const request = { params: { address: 'proef' }, query, scope };
    return {
        done: get(
            request as unknown as MedusaRequest,
            response as unknown as MedusaResponse,
        ),
        response,
    };
}

afterEach(() => {
    vi.resetAllMocks();
});

describe.each([
    ['a dish', getDish, readDish],
    ['a package', getPackage, readPackage],
])('the address of %s', (_, get, read) => {
    it('asks for no draft without a code', async () => {
        read.mockResolvedValue(PAGE);
        const { done, response } = ask(get);
        await done;
        expect(read).toHaveBeenCalledWith(scope, 'proef', null);
        expect(response.json).toHaveBeenCalledWith(PAGE);
        expect(response.set).not.toHaveBeenCalled();
    });

    it('passes on the id in a good code and is never kept', async () => {
        checkPreviewCode.mockReturnValue('prod_draft');
        read.mockResolvedValue(PAGE);
        const { done, response } = ask(get, { code: 'good' });
        await done;
        expect(read).toHaveBeenCalledWith(scope, 'proef', 'prod_draft');
        expect(response.set).toHaveBeenCalledWith(
            'cache-control',
            'no-store',
        );
    });

    it('gives "not found" for a draft with a wrong code', async () => {
        checkPreviewCode.mockReturnValue(null);
        read.mockResolvedValue(null);
        await expect(
            ask(get, { code: 'wrong' }).done,
        ).rejects.toMatchObject({ code: 'shop:not_found' });
        expect(read).toHaveBeenCalledWith(scope, 'proef', null);
    });
});
