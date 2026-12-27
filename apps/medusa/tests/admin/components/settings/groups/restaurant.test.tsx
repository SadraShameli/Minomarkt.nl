import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
    ask,
    expectRefused,
    fill,
    savedBody,
    showGroup,
} from './show-group.tsx';

const DELIVERY = 'fields.restaurant.deliveryUrl.label';

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('the restaurant', () => {
    it('refuses a link without https', async () => {
        await showGroup(SettingGroup.Restaurant);
        fill(DELIVERY, 'http://bezorgen.example.test');
        await expectRefused();
    });

    it('saves an empty link for delivery', async () => {
        await showGroup(SettingGroup.Restaurant, {
            content: { deliveryUrl: 'https://bezorgen.example.test' },
        });
        fill(DELIVERY, '');
        expect(await savedBody()).toMatchObject({
            content: { deliveryUrl: '' },
        });
    });

    it('adds a way of paying and refuses a double cuisine', async () => {
        await showGroup(SettingGroup.Restaurant, {
            content: { cuisines: ['Grill', 'Toast'] },
        });
        fireEvent.click(
            screen.getByLabelText(
                'fields.restaurant.paymentAccepted.choices.Cash',
            ),
        );
        const [first] = screen.getAllByLabelText(
            'fields.restaurant.cuisines.item.label',
        );
        fireEvent.change(first as Element, { target: { value: 'toast' } });
        await expectRefused();
        fireEvent.change(first as Element, { target: { value: 'Grill' } });
        expect(await savedBody()).toMatchObject({
            content: { paymentAccepted: ['Cash'] },
        });
    });
});
