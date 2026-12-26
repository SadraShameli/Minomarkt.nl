import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ask, expectRefused, fill, savedBody, showGroup } from './show-group.tsx';

const NO_SMS = 'notices.keys.birdMissing';

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('the keys of services', () => {
    it('warn when a needed key is missing', async () => {
        await showGroup(SettingGroup.Keys);
        expect(screen.getByText('notices.keys.lettermintMissing')).toBeTruthy();
        expect(screen.getByText(NO_SMS)).toBeTruthy();
        fireEvent.click(screen.getByLabelText('fields.keys.smsEnabled.label'));
        expect(screen.queryByText(NO_SMS)).toBeNull();
    });

    it.each([
        ['test', 'live', 'mollieNotUsed'],
        ['live', 'live', 'mollieLive'],
        ['live', 'test', 'mollieTest'],
    ])(
        'say what a key of Mollie does: %s shop, %s key',
        async (mode, mollieKey, note) => {
            await showGroup(SettingGroup.Keys, {
                facts: { mode, mollieKey },
                keys: { mollieKey: 'set' },
            });
            expect(screen.getByText(`notices.keys.${note}`)).toBeTruthy();
        },
    );

    it.each(['AB', 'WayTooLongSender', '12345'])(
        'refuse the sender %s',
        async (sender) => {
            await showGroup(SettingGroup.Keys);
            fill('fields.keys.birdSender.label', sender);
            await expectRefused();
        },
    );

    it('send only what was typed', async () => {
        await showGroup(SettingGroup.Keys, { keys: { birdKey: 'set' } });
        fill('fields.keys.postcodeKey.label', 'invented-key');
        fill('fields.keys.postcodeSecret.label', 'invented-secret');
        expect(await savedBody()).toMatchObject({
            content: {},
            keys: {
                postcodeKey: 'invented-key',
                postcodeSecret: 'invented-secret',
            },
        });
    });
});
