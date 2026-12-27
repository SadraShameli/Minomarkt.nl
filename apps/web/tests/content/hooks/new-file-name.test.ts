import type { PayloadRequest } from 'payload';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { nameReplacedFile } from '~/content/hooks/new-file-name';

type OperationArguments = Parameters<typeof nameReplacedFile>[0];

const NOW = new Date('2027-01-09T12:00:00.000Z');

async function nameAfter(operation: string, name: string) {
    const req = { file: { name } } as unknown as PayloadRequest;
    await nameReplacedFile({ operation, req } as unknown as OperationArguments);
    return req.file?.name;
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
    vi.useRealTimers();
});

it('gives a replaced file a name that no file had before', async () => {
    const first = await nameAfter('update', 'pizza.margherita.jpg');
    expect(first).toBe(`pizza.margherita-${NOW.getTime()}.jpg`);
    vi.advanceTimersByTime(1000);
    expect(await nameAfter('update', String(first))).toBe(
        `pizza.margherita-${NOW.getTime() + 1000}.jpg`,
    );
});

it('leaves the name of a new file as it is', async () => {
    expect(await nameAfter('create', 'pizza.jpg')).toBe('pizza.jpg');
});
