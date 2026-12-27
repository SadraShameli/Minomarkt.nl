import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/api/store/shop/menu/route';

const { checkPreviewCode, readCatalogue } = vi.hoisted(() => ({
    checkPreviewCode: vi.fn(),
    readCatalogue: vi.fn(),
}));

vi.mock('~/workflows/catalogue/preview-code', () => ({
    checkPreviewCode,
}));
vi.mock('~/workflows/menu/read-catalogue', () => ({ readCatalogue }));

const MENU = { invented: true };
const scope = {};

async function ask(query: object = {}, locale?: string) {
    const response = { json: vi.fn(), set: vi.fn() };
    readCatalogue.mockResolvedValue(MENU);
    await GET(
        { locale, query, scope } as unknown as MedusaRequest,
        response as unknown as MedusaResponse,
    );
    expect(response.json).toHaveBeenCalledWith(MENU);
    return response;
}

afterEach(() => {
    vi.resetAllMocks();
});

describe('the address of the menu', () => {
    it('asks for no draft without a code', async () => {
        const response = await ask();
        expect(readCatalogue).toHaveBeenCalledWith(scope, null, 'nl');
        expect(response.set).not.toHaveBeenCalled();
    });

    it('asks in the language of the visitor', async () => {
        await ask({}, 'ar');
        expect(readCatalogue).toHaveBeenCalledWith(scope, null, 'ar');
    });

    it('passes on the id in a good code and is never kept', async () => {
        checkPreviewCode.mockReturnValue('prod_draft');
        const response = await ask({ code: 'good' });
        expect(readCatalogue).toHaveBeenCalledWith(scope, 'prod_draft', 'nl');
        expect(response.set).toHaveBeenCalledWith('cache-control', 'no-store');
    });

    it('gives no draft with a wrong code', async () => {
        checkPreviewCode.mockReturnValue(null);
        await ask({ code: 'wrong' });
        expect(readCatalogue).toHaveBeenCalledWith(scope, null, 'nl');
    });
});
