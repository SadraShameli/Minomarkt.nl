import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { lastChangeOf } from '../../../../../src/admin/components/settings/last-change.ts';
import { ask, savedBody, showGroup } from './show-group.tsx';

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('stopping the jobs', () => {
    it('warns what stops, and saves', async () => {
        await showGroup(SettingGroup.Running);
        expect(screen.queryByText('notices.running.stopped')).toBeNull();
        fireEvent.click(
            screen.getByLabelText('fields.running.jobsStopped.label'),
        );
        expect(screen.getByText('notices.running.stopped')).toBeTruthy();
        expect(await savedBody()).toMatchObject({
            content: { jobsStopped: true },
        });
    });

    it('finds who stopped them', () => {
        const versions = [true, true, false].map((jobsStopped, index) => ({
            content: { jobsStopped },
            id: `v${3 - index}`,
            person: null,
            time: '2030-01-09T12:00:00.000Z',
        }));
        const change = lastChangeOf(
            versions,
            ({ content }) => content.jobsStopped === true,
        );
        expect(change?.id).toBe('v2');
    });
});
