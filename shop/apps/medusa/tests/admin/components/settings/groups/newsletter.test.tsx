import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ask, expectRefused, fill, savedBody, showGroup } from './show-group.tsx';

const ADDRESS = 'https://example.test/brevo?token=invented';

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('the newsletter', () => {
    it('shows the address for Brevo to copy', async () => {
        await showGroup(SettingGroup.Newsletter, {
            facts: { brevoAddress: ADDRESS },
            keys: { webhookSecret: 'set' },
        });
        expect(screen.getByText(ADDRESS)).toBeTruthy();
    });

    it('lets nobody type the secret', async () => {
        await showGroup(SettingGroup.Newsletter);
        expect(
            screen.queryByLabelText('fields.newsletter.webhookSecret.label'),
        ).toBeNull();
        expect(
            screen.getByText('notices.newsletter.noAddress'),
        ).toBeTruthy();
    });

    it('takes digits for list and mail', async () => {
        await showGroup(SettingGroup.Newsletter);
        fill('fields.newsletter.brevoListId.label', 'list');
        await expectRefused();
        fill('fields.newsletter.brevoListId.label', '12');
        fill('fields.newsletter.brevoKey.label', 'invented-key');
        expect(await savedBody()).toMatchObject({
            content: { brevoListId: '12' },
            keys: { brevoKey: 'invented-key' },
        });
    });
});
