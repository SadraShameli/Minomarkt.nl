import { fireEvent, render, screen, within } from '@testing-library/react';
import { type ReactElement, type ReactNode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RequestStart } from '~/features/requests/request-start';

const { hasReducedMotion } = vi.hoisted(() => ({ hasReducedMotion: vi.fn() }));

vi.mock('~/components/motion/reduced', () => ({ hasReducedMotion }));
vi.mock('~/components/motion/enter', async () => {
    const { cloneElement } = await import('react');
    return {
        Enter: ({
            children,
            render: element,
        }: {
            children: ReactNode;
            render: ReactElement<{ children?: ReactNode }>;
        }) => cloneElement(element, {}, children),
    };
});

const LOADING = { timeout: 15_000 };
const scrollIntoView = vi.fn();
let hasMouse = true;

function Request() {
    const [entry, setEntry] = useState({ date: '', name: '', people: '' });
    return (
        <section aria-label="Aanvraag" id="aanvragen">
            {(['name', 'date', 'people'] as const).map((name) => (
                <input
                    aria-label={name}
                    key={name}
                    name={name}
                    onChange={({ target }) => {
                        setEntry((before) => ({
                            ...before,
                            [name]: target.value,
                        }));
                    }}
                    value={entry[name]}
                />
            ))}
            <output>{`${entry.date} ${entry.people}`}</output>
        </section>
    );
}

async function start(date: string, people: string): Promise<void> {
    render(
        <>
            <RequestStart anchor="aanvragen" title="Vraag catering aan" />
            <Request />
        </>,
    );
    fireEvent.change(await screen.findByLabelText('Datum', {}, LOADING), {
        target: { value: date },
    });
    fireEvent.change(screen.getByLabelText('Aantal personen'), {
        target: { value: people },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Vraag catering aan' }));
}

const request = () => within(screen.getByRole('region', { name: 'Aanvraag' }));

beforeEach(() => {
    hasMouse = true;
    hasReducedMotion.mockReturnValue(false);
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    vi.stubGlobal('matchMedia', () => ({ matches: hasMouse }));
});

afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
});

describe('RequestStart', () => {
    it('fills both fields and goes to the first field', async () => {
        await start('09/01/2027', '25');

        expect(request().getByRole('status').textContent).toBe('09/01/2027 25');
        expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' });
        expect(document.activeElement).toBe(request().getByLabelText('name'));
    });

    it('opens no keyboard on a phone', async () => {
        hasMouse = false;
        await start('', '25');

        expect(request().getByRole('status').textContent).toBe(' 25');
        expect(document.activeElement).not.toBe(
            request().getByLabelText('name'),
        );
    });

    it('moves at once for who asked for less movement', async () => {
        hasReducedMotion.mockReturnValue(true);
        await start('', '');

        expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant' });
    });
});
