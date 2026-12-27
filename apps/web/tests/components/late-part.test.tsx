import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { askedAgain } from '~/components/late-part';

const { showMissingPart } = vi.hoisted(() => ({ showMissingPart: vi.fn() }));

vi.mock('~/components/messages', () => ({ showMissingPart }));

interface DishProps {
    readonly name: string;
}

function Dish({ name }: DishProps) {
    return <p>Eet smakelijk met {name}</p>;
}

const OFFLINE = new Error('Offline');
const ask = vi.fn<() => Promise<ComponentType<DishProps>>>();
const report = vi.fn();

function pressAgain(): void {
    fireEvent.click(screen.getByRole('button', { name: 'Opnieuw proberen' }));
}

beforeEach(() => {
    ask.mockReset().mockResolvedValue(Dish);
    vi.stubGlobal('reportError', report);
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

it('gives the part itself when its file is there', async () => {
    await expect(askedAgain(ask)()).resolves.toBe(Dish);
    expect(report).not.toHaveBeenCalled();
});

it('says that a part is missing, and gets it at a press', async () => {
    ask.mockRejectedValueOnce(OFFLINE);
    const Shown = await askedAgain(ask)();
    render(<Shown name="kapsalon" />);
    expect(screen.getByRole('alert').textContent).toContain(
        'Dit onderdeel kon niet worden geladen.',
    );
    expect(report).toHaveBeenCalledExactlyOnceWith(OFFLINE);
    pressAgain();
    expect(
        await screen.findByText('Eet smakelijk met kapsalon'),
    ).toBeDefined();
    expect(showMissingPart).not.toHaveBeenCalled();
});

it('offers a new page when the file stays away, and keeps its button', async () => {
    ask.mockRejectedValue(OFFLINE);
    const Shown = await askedAgain(ask)();
    render(<Shown name="kapsalon" />);
    pressAgain();
    await waitFor(() => expect(showMissingPart).toHaveBeenCalledOnce());
    ask.mockResolvedValue(Dish);
    pressAgain();
    expect(
        await screen.findByText('Eet smakelijk met kapsalon'),
    ).toBeDefined();
});
