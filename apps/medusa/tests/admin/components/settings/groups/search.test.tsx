import { ProblemCode } from '@minomarkt/shared/problems';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ask, fill, press, showGroup } from './show-group.tsx';

const SEARCH_KEY = 'fields.search.searchKey.label';

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('search', () => {
    it('says that a new key starts one full rebuild', async () => {
        await showGroup(SettingGroup.Search);
        expect(screen.getByText('notices.search.rebuild')).toBeTruthy();
    });

    it('shows at the search key that it may write', async () => {
        await showGroup(SettingGroup.Search, { content: { appId: 'APP' } });
        fill(SEARCH_KEY, 'invented-write-key');
        ask.mockResolvedValueOnce(
            Response.json(
                {
                    code: ProblemCode.DetailsMissing,
                    values: {
                        fields: [{ fault: 'invalid', field: 'searchKey' }],
                    },
                },
                { status: 400 },
            ),
        );
        press('form.save');
        await screen.findByRole('alert');
        expect(
            screen.getByLabelText(SEARCH_KEY).getAttribute('aria-invalid'),
        ).toBe('true');
    });
});
