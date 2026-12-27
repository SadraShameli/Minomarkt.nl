import type { PayloadRequest } from 'payload';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { nameReplacedPhoto } from '~/content/hooks/new-file-name';

type OperationArguments = Parameters<typeof nameReplacedPhoto>[0];

const NOW = new Date('2027-01-09T12:00:00.000Z');

async function nameAfter(
    operation: string,
    name: string,
    mimetype = 'image/jpeg',
) {
    const req = { file: { mimetype, name } } as unknown as PayloadRequest;
    await nameReplacedPhoto({
        operation,
        req,
    } as unknown as OperationArguments);
    return req.file?.name;
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
    vi.useRealTimers();
});

it('gives a replaced photo a name that no file had before', async () => {
    const first = await nameAfter('update', 'pizza.margherita.jpg');
    expect(first).toBe(`pizza.margherita-${NOW.getTime()}.jpg`);
    vi.advanceTimersByTime(1000);
    expect(await nameAfter('update', String(first))).toBe(
        `pizza.margherita-${NOW.getTime() + 1000}.jpg`,
    );
});

it('leaves the name of a new photo as it is', async () => {
    expect(await nameAfter('create', 'pizza.jpg')).toBe('pizza.jpg');
});

it('leaves the name of another file, which visitors read', async () => {
    expect(await nameAfter('update', 'menu.pdf', 'application/pdf')).toBe(
        'menu.pdf',
    );
});
