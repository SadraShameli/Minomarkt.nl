import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { typedForms } from '~/admin/components/access/typed-forms';
import { PairDrawer } from '~/admin/routes/bonnen/pair-drawer';

const KEY = 'a'.repeat(64);
const { askQuestion, run } = vi.hoisted(() => ({
    askQuestion: vi.fn(),
    run: vi.fn(),
}));
const writeText = vi.fn();
const onPaired = vi.fn(async () => undefined);

vi.mock('~/admin/components/access/ask-question', () => ({ askQuestion }));
vi.mock('~/admin/components/access/use-confirmed-action', () => ({
    useConfirmedAction: () => ({ isRunning: false, run }),
}));

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    writeText.mockResolvedValue(undefined);
    askQuestion.mockResolvedValue(true);
    run.mockResolvedValue({
        answer: { key: KEY, station: { id: 'station_1', name: 'Keuken' } },
        isDone: true,
    });
});

function pressClose(): void {
    fireEvent.click(screen.getByRole('button', { name: 'pair.close' }));
}

async function pair(): Promise<HTMLInputElement> {
    render(<PairDrawer onPaired={onPaired} />);
    fireEvent.click(screen.getByRole('button', { name: 'pair.title' }));
    const name = await screen.findByLabelText('pair.name');
    fireEvent.change(name, { target: { value: 'Keuken' } });
    const form = name.closest('form');
    if (form === null) {
        throw new Error('The name stands outside a form.');
    }
    fireEvent.submit(form);
    return screen.findByLabelText<HTMLInputElement>('pair.stationKey');
}

describe('pairing a station', () => {
    it('shows the number, and the key behind dots', async () => {
        const key = await pair();
        expect(run).toHaveBeenCalledWith(
            expect.objectContaining({
                address: '/admin/shop/printing/stations',
                body: { name: 'Keuken', paper: 'thermal' },
            }),
        );
        expect(screen.getByText('station_1')).toBeDefined();
        expect(key.type).toBe('password');
        fireEvent.click(screen.getByRole('button', { name: 'pair.revealKey' }));
        expect(key.type).toBe('text');
        expect(onPaired).toHaveBeenCalledOnce();
    });

    it('shows the key to copy by hand when copying fails', async () => {
        writeText.mockRejectedValue(new Error('not allowed'));
        const key = await pair();
        fireEvent.click(screen.getByRole('button', { name: 'pair.copy' }));
        expect(await screen.findByText('pair.copyFailed')).toBeDefined();
        expect(key.type).toBe('text');
    });

    it.each([
        [
            'Escape',
            (key: HTMLElement) => fireEvent.keyDown(key, { key: 'Escape' }),
        ],
        ['the button', pressClose],
    ])('asks before %s takes a key away', async (_name, leave) => {
        askQuestion.mockResolvedValue(false);
        const key = await pair();
        expect(typedForms.isAny()).toBe(true);
        leave(key);
        await waitFor(() => expect(askQuestion).toHaveBeenCalledOnce());
        expect(screen.getByLabelText('pair.stationKey')).toBe(key);
    });

    it.each([
        [
            'with the button',
            () =>
                fireEvent.click(
                    screen.getByRole('button', { name: 'pair.copy' }),
                ),
        ],
        [
            'by hand',
            (key: HTMLElement) => {
                fireEvent.click(
                    screen.getByRole('button', { name: 'pair.revealKey' }),
                );
                fireEvent.copy(key);
            },
        ],
    ])('asks nothing after the key was copied %s', async (_name, copy) => {
        copy(await pair());
        await waitFor(() => expect(typedForms.isAny()).toBe(false));
        pressClose();
        await waitFor(() => {
            expect(screen.queryByLabelText('pair.stationKey')).toBeNull();
        });
        expect(askQuestion).not.toHaveBeenCalled();
    });

    it('forgets the key when it is closed', async () => {
        await pair();
        pressClose();
        await waitFor(() => {
            expect(screen.queryByLabelText('pair.stationKey')).toBeNull();
        });
        fireEvent.click(screen.getByRole('button', { name: 'pair.title' }));
        expect(await screen.findByLabelText('pair.name')).toBeDefined();
        expect(screen.queryByDisplayValue(KEY)).toBeNull();
    });

    it('gives no key when the question is cancelled', async () => {
        run.mockResolvedValue({ isCancelled: true, isDone: false });
        await expect(pair()).rejects.toThrow('pair.stationKey');
        expect(onPaired).not.toHaveBeenCalled();
    });
});
