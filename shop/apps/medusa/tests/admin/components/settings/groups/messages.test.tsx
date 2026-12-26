import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ask, savedBody, showGroup } from './show-group.tsx';

const facts = {
    alertSwitches: [{ group: null, kind: 'stock_out', label: 'Uitverkocht' }],
    messageSwitches: [
        {
            group: 'Bestellingen',
            kind: 'order_confirmed',
            label: 'Bestelling ontvangen',
        },
        { group: 'Sms', kind: 'order_ready_sms', label: 'Klaar per sms' },
    ],
};

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('messages on or off', () => {
    it('gives every kind of the registry its switch', async () => {
        await showGroup(SettingGroup.Messages, { facts });
        for (const { label } of [
            ...facts.alertSwitches,
            ...facts.messageSwitches,
        ]) {
            expect(screen.getByLabelText(label)).toBeTruthy();
        }
        expect(screen.getByText('Bestellingen')).toBeTruthy();
    });

    it('switches one off and keeps the rest', async () => {
        await showGroup(SettingGroup.Messages, { facts });
        fireEvent.click(screen.getByLabelText('Bestelling ontvangen'));
        expect(await savedBody()).toMatchObject({
            content: {
                kinds: { order_confirmed: false, order_ready_sms: true },
            },
        });
    });

    it('shows that a new mailbox waits', async () => {
        await showGroup(SettingGroup.Messages, {
            facts: { ...facts, waitingMailbox: 'new@example.test' },
        });
        expect(screen.getByText('notices.messages.waiting')).toBeTruthy();
    });
});
