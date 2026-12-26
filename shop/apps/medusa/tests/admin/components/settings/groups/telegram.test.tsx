import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ask, fill, savedBody, showGroup } from './show-group.tsx';

const LOCAL = 'fields.telegram.bots.localWebhookUrl.label';
const content = { bots: [{ id: 'main' }] };
const STATUS = {
    failed: [],
    status: {
        telegram: {
            content: {
                bots: [
                    {
                        connection: 'connected',
                        id: 'main',
                        lastError: null,
                        name: 'invented_bot',
                        waiting: 0,
                    },
                ],
            },
            isRead: true,
        },
    },
};

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('Telegram', () => {
    it.each([
        ['live', false],
        ['test', false],
        ['local', true],
    ])('in a %s shop shows the local address: %s', async (mode, isShown) => {
        await showGroup(SettingGroup.Telegram, { content, facts: { mode } });
        expect(screen.queryByLabelText(LOCAL) !== null).toBe(isShown);
    });

    it('sends the key of its own bot', async () => {
        await showGroup(SettingGroup.Telegram, { content });
        fill('fields.telegram.bots.token.label', 'invented-token');
        expect(await savedBody()).toMatchObject({
            content: {},
            keys: { 'main:token': 'invented-token' },
        });
    });

    it('shows the name of the bot', async () => {
        const shown = showGroup(SettingGroup.Telegram, { content });
        const answer = ask.getMockImplementation();
        ask.mockImplementation(async (address: string, init?: RequestInit) =>
            address === '/admin/shop/status'
                ? Response.json(STATUS)
                : answer?.(address, init),
        );
        await shown;
        expect(
            await screen.findByText('notices.telegram.name'),
        ).toBeTruthy();
    });
});
