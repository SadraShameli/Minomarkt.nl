import { mkdir, writeFile } from 'node:fs/promises';

import { matching } from '@minomarkt/medusa/tests/matching';
import { beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { keepMessage } from '~/lib/kept-message';

vi.mock('node:fs/promises', () => ({
    mkdir: vi.fn(async () => undefined),
    writeFile: vi.fn(async () => undefined),
}));

const MESSAGE = {
    buttons: [],
    channel: 'sms',
    html: null,
    kind: 'order_ready_sms',
    receiver: '+31600000000',
    subject: '',
    text: 'Je bestelling is klaar.',
} as const;

beforeEach(() => {
    vi.clearAllMocks();
});

it('writes one file per message in the folder of this computer', async () => {
    await keepMessage('msg_1', MESSAGE);
    await keepMessage('msg_1', MESSAGE);
    expect(mkdir).toHaveBeenCalledWith(
        expect.stringMatching(/\/shop\/\.local\/messages$/),
        expect.objectContaining({ recursive: true }),
    );
    const [first, second] = vi.mocked(writeFile).mock.calls;
    expect(first?.[0]).toMatch(/\/shop\/\.local\/messages\/msg_1\.json$/);
    expect(second?.[0]).toBe(first?.[0]);
    expect(JSON.parse(z.string().parse(first?.[1]))).toEqual({
        ...MESSAGE,
        keptAt: matching(expect.stringMatching(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/)),
    });
});
