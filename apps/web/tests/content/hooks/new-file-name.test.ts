import type { PayloadRequest } from 'payload';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { nameReplacedPhoto } from '~/content/hooks/new-file-name';

const NOW = new Date('2027-01-09T12:00:00.000Z');

function nameAfter(
    operation: string,
    name: string,
    mimetype = 'image/jpeg',
): string {
    const file = { data: Buffer.from(''), mimetype, name, size: 0 };
    const req: Pick<PayloadRequest, 'file'> = { file };
    nameReplacedPhoto({ operation, req });
    return String(req.file?.name);
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
    vi.useRealTimers();
});

it('gives a replaced photo a name that no file had before', () => {
    const first = nameAfter('update', 'pizza.margherita.jpg');
    expect(first).toBe(`pizza.margherita-${NOW.getTime()}.jpg`);
    vi.advanceTimersByTime(1000);
    expect(nameAfter('update', first)).toBe(
        `pizza.margherita-${NOW.getTime() + 1000}.jpg`,
    );
});

it('leaves the name of a new photo as it is', () => {
    expect(nameAfter('create', 'pizza.jpg')).toBe('pizza.jpg');
});

it('leaves the name of another file, which visitors read', () => {
    expect(nameAfter('update', 'menu.pdf', 'application/pdf')).toBe('menu.pdf');
});
