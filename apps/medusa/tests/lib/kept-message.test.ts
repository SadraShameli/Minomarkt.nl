import { mkdir, writeFile } from 'node:fs/promises';

import { beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { keepMessage } from '~/lib/kept-message';

const place = vi.hoisted((): { MESSAGES_FOLDER: string | undefined } => ({
    MESSAGES_FOLDER: '/kept/messages',
}));

vi.mock('~/environment', () => ({ readEnvironment: () => place }));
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
    place.MESSAGES_FOLDER = '/kept/messages';
});

it('writes one file per message in the folder of the setting', async () => {
    await keepMessage('msg_1', MESSAGE);
    await keepMessage('msg_1', MESSAGE);
    expect(mkdir).toHaveBeenCalledWith(
        '/kept/messages',
        expect.objectContaining({ recursive: true }),
    );
    const [first, second] = vi.mocked(writeFile).mock.calls;
    expect(first?.[0]).toBe('/kept/messages/msg_1.json');
    expect(second?.[0]).toBe(first?.[0]);
    expect(JSON.parse(z.string().parse(first?.[1]))).toEqual({
        ...MESSAGE,
        keptAt: expect.stringMatching(
            /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/,
        ) as unknown,
    });
});

it('fails loud without a folder', async () => {
    place.MESSAGES_FOLDER = undefined;
    await expect(keepMessage('msg_1', MESSAGE)).rejects.toThrow(
        'MESSAGES_FOLDER',
    );
    expect(writeFile).not.toHaveBeenCalled();
});
