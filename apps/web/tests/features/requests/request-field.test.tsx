import { RequestForms } from '@minomarkt/shared/request-forms';
import { FormKind } from '@minomarkt/shared/values/requests';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DateField } from '~/features/requests/date-field';
import { focusQuietly } from '~/features/requests/quiet-focus';
import { RequestField } from '~/features/requests/request-field';

const date = RequestForms[FormKind.Catering].fields[2];

function DateExample() {
    const [value, setValue] = useState('');
    return (
        <RequestField
            error={undefined}
            dateField={DateField}
            field={date}
            fieldRef={() => undefined}
            hasFocus={false}
            id="date"
            onBlur={() => undefined}
            onChange={setValue}
            value={value}
        />
    );
}

function showDate(): Promise<HTMLInputElement> {
    render(<DateExample />);
    return screen.findByLabelText<HTMLInputElement>(/Datum/);
}

beforeEach(() => {
    vi.useFakeTimers({
        now: new Date('2027-01-30T12:00:00Z'),
        toFake: ['Date'],
    });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the date', () => {
    it('has the sign of a calendar, which is no button', async () => {
        const field = await showDate();
        const sign = field.parentElement?.querySelector('svg');
        expect(sign?.getAttribute('class')).toContain('pointer-events-none');
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('opens on focus with the month of tomorrow, today off', async () => {
        const field = await showDate();
        fireEvent.focus(field);
        await screen.findByText(/januari 2027/i);
        const [today] = screen.getAllByRole('button', { name: /30 januari/ });
        expect(today?.hasAttribute('disabled')).toBe(true);
    });

    it('follows a typed date and stays for one that does not exist', async () => {
        const field = await showDate();
        fireEvent.focus(field);
        fireEvent.change(field, { target: { value: '12/05/2027' } });
        await screen.findByText(/mei 2027/i);
        fireEvent.change(field, { target: { value: '31/04/2027' } });
        expect(screen.getByText(/mei 2027/i)).toBeDefined();
    });

    it('goes into the calendar with arrow down and back after choosing', async () => {
        const field = await showDate();
        fireEvent.keyDown(field, { key: 'ArrowDown' });
        const day = await screen.findByRole('button', { name: /31 januari/ });
        await waitFor(() => {
            expect(document.activeElement).toBe(day);
        });
        fireEvent.click(day);
        expect(field.value).toBe('31/01/2027');
        expect(document.activeElement).toBe(field);
        await waitFor(() => {
            expect(screen.queryByText(/januari 2027/i)).toBeNull();
        });
    });

    it('opens nothing when a mistake gives it the focus', async () => {
        focusQuietly(await showDate());
        expect(screen.queryByText(/januari 2027/i)).toBeNull();
    });
});
