import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { expect, it, vi } from 'vitest';

import { GET } from '../../../../../src/api/api/media/file/[file]/route.ts';

vi.mock('../../../../../src/environment.ts', () => ({
    readEnvironment: () => ({ SITE_ADDRESS: 'https://shop.example.test' }),
}));

function askFor(file: string): unknown {
    const redirect = vi.fn();
    const response = { redirect, set: () => response };
    GET(
        { params: { file } } as unknown as MedusaRequest,
        response as unknown as MedusaResponse,
    );
    return redirect.mock.lastCall?.[0];
}

it.each([
    ['soep.webp', 'soep.webp'],
    ['soep & kaas.webp', 'soep%20%26%20kaas.webp'],
    ['//other.example.test/a', '%2F%2Fother.example.test%2Fa'],
])('sends %s to the site and nowhere else', (file, wanted) => {
    expect(askFor(file)).toBe(
        `https://shop.example.test/api/media/file/${wanted}`,
    );
});
