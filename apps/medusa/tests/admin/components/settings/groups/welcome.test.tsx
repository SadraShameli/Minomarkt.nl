import { ProblemCode } from '@minomarkt/shared/problems';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ask, expectRefused, press, showGroup } from './show-group.tsx';

const ENABLED = 'fields.welcome.enabled.label';
const facts = { welcomeCoupons: [{ code: 'VOORBEELD', id: 'promo_1' }] };

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('the welcome offer', () => {
    it('goes on only with a code', async () => {
        await showGroup(SettingGroup.Welcome, { facts });
        fireEvent.click(screen.getByLabelText(ENABLED));
        await expectRefused();
    });

    it('says when the chosen code is gone', async () => {
        await showGroup(SettingGroup.Welcome, {
            content: { enabled: false, promotionId: 'promo_gone' },
            facts,
        });
        expect(screen.getByText('notices.welcome.gone')).toBeTruthy();
    });

    it('shows at the code that the server refused it', async () => {
        await showGroup(SettingGroup.Welcome, {
            content: { enabled: false, promotionId: 'promo_1' },
            facts,
        });
        fireEvent.click(screen.getByLabelText(ENABLED));
        ask.mockResolvedValueOnce(
            Response.json(
                {
                    code: ProblemCode.DetailsMissing,
                    values: {
                        fields: [{ fault: 'invalid', field: 'promotionId' }],
                    },
                },
                { status: 400 },
            ),
        );
        press('form.save');
        expect((await screen.findByRole('alert')).id).toBe(
            screen
                .getByLabelText('fields.welcome.promotionId.label')
                .getAttribute('aria-describedby')
                ?.split(' ')
                .at(-1),
        );
    });

    it('opens the page in Payload and stores nothing for it', async () => {
        await showGroup(SettingGroup.Welcome, { facts });
        expect(screen.getByText('content.welcome.title')).toBeTruthy();
        expect(screen.queryByLabelText('content.welcome.title')).toBeNull();
    });
});
