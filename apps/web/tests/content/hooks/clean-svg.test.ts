import type { PayloadRequest } from 'payload';
import { describe, expect, it, vi } from 'vitest';

import { cleanSvg } from '~/content/hooks/clean-svg';

type HookArguments = Parameters<typeof cleanSvg>[0];

function drawing(inside: string): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 9 9">${inside}</svg>`;
}

function requestWith(text: string, name = 'logo.svg'): PayloadRequest {
    const data = Buffer.from(text);
    return {
        file: { data, mimetype: 'image/svg+xml', name, size: data.length },
        payload: { logger: { info: vi.fn() } },
        t: (key: string) => key,
    } as unknown as PayloadRequest;
}

async function clean(req: PayloadRequest): Promise<string | undefined> {
    await cleanSvg({ req } as unknown as HookArguments);
    return req.file?.data.toString('utf8');
}

describe('cleanSvg', () => {
    it('takes out a script', async () => {
        const text = drawing('<script>alert(1)</script><path d="M0 0h9"/>');
        const cleaned = await clean(requestWith(text));
        expect(cleaned).not.toContain('script');
        expect(cleaned).toContain('<path d="M0 0h9"/>');
    });

    it('takes out an event', async () => {
        const text = drawing('<path onclick="alert(1)" d="M0 0h9"/>');
        await expect(clean(requestWith(text))).resolves.toBe(
            drawing('<path d="M0 0h9"/>'),
        );
    });

    it('takes out a link that runs code and keeps its drawing', async () => {
        const text = drawing(
            '<a href="javascript:alert(1)"><path d="M0 0h9"/></a>',
        );
        await expect(clean(requestWith(text))).resolves.toBe(
            drawing('<path d="M0 0h9"/>'),
        );
    });

    it('leaves a safe drawing as it is', async () => {
        const text = drawing('<path id="a" fill="none" d="M0.50 0h9.000"/>');
        await expect(clean(requestWith(text))).resolves.toBe(text);
    });

    it('gives the size of the cleaned file', async () => {
        const req = requestWith(drawing('<script>alert(1)</script>'));
        await clean(req);
        expect(req.file?.size).toBe(req.file?.data.length);
    });

    it('refuses what it cannot read, in Dutch', async () => {
        const message: unknown = expect.stringContaining(
            'Deze SVG kan niet worden gelezen.',
        );
        await expect(clean(requestWith('<svg><g'))).rejects.toMatchObject({
            data: {
                errors: [
                    {
                        message,
                        path: 'file',
                    },
                ],
            },
            status: 400,
        });
    });

    it('leaves another kind of file alone', async () => {
        const req = requestWith('no drawing', 'photo.jpg');
        await expect(clean(req)).resolves.toBe('no drawing');
    });

    it('does nothing without a file', async () => {
        const req = { file: undefined } as unknown as PayloadRequest;
        await expect(clean(req)).resolves.toBeUndefined();
    });
});
