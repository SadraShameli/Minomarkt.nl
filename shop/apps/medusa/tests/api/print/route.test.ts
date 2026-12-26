import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { describe, expect, it, vi } from 'vitest';

import { GET } from '../../../src/api/print/[file]/route.ts';

vi.mock('@minomarkt/print/styles/stylesheets', () => ({
    readStylesheet: async (paper: string) => `@page{size:${paper}}`,
    STYLESHEETS: { a4: 'receipt-a4.css', thermal: 'receipt-thermal.css' },
}));

async function ask(file: string) {
    const response = {
        send: vi.fn(),
        sendStatus: vi.fn(),
        setHeader: vi.fn(),
        type: vi.fn().mockReturnThis(),
    };
    await GET(
        { params: { file } } as unknown as MedusaRequest,
        response as unknown as MedusaResponse,
    );
    return response;
}

describe('the stylesheet of a receipt', () => {
    it.each(['a4', 'thermal'])('of %s is text/css', async (paper) => {
        const { send, type } = await ask(`receipt-${paper}.css`);
        expect(type).toHaveBeenCalledWith('text/css');
        expect(send).toHaveBeenCalledWith(`@page{size:${paper}}`);
    });

    it.each(['receipt-other.css', '..', 'receipt-a4.css.map'])(
        'does not exist as %s',
        async (file) => {
            const { send, sendStatus } = await ask(file);
            expect(sendStatus).toHaveBeenCalledWith(404);
            expect(send).not.toHaveBeenCalled();
        },
    );
});
