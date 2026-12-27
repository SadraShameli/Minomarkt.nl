import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
    ask,
    expectRefused,
    fill,
    savedBody,
    showGroup,
} from './show-group.tsx';

const RESTART = 'notices.errors.restart';

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('error reports', () => {
    it('offer the restart for another server address', async () => {
        await showGroup(SettingGroup.Errors);
        expect(screen.queryByText(RESTART)).toBeNull();
        fill(
            'fields.errors.serverDsn.label',
            'https://key@errors.example.test/1',
        );
        expect(screen.getByText(RESTART)).toBeTruthy();
        expect(
            screen.getByRole('button', { name: 'system.restart' }),
        ).toHaveProperty('type', 'button');
        expect(await savedBody()).toMatchObject({
            content: { serverDsn: 'https://key@errors.example.test/1' },
        });
    });

    it.each(['1.1', '-0.1'])('refuse a share of %s', async (share) => {
        await showGroup(SettingGroup.Errors);
        fill('fields.errors.browserTraces.label', share);
        await expectRefused();
    });
});
