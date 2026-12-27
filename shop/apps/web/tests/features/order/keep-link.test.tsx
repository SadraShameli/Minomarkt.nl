import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { KeepLink } from '~/features/order/keep-link';

const ADDRESS =
    'https://shop.example.test/afrekenen/order-received/1001/?key=invented';

const print = vi.fn();
const writeText = vi.fn();

async function pressCopy(): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Link kopiëren' }));
        await vi.advanceTimersByTimeAsync(0);
    });
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    vi.stubGlobal('print', print);
    writeText.mockResolvedValue(undefined);
    render(<KeepLink address={ADDRESS} />);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('KeepLink', () => {
    it('shows and copies the whole private link', async () => {
        expect(screen.getByText(ADDRESS)).toBeDefined();
        await pressCopy();
        expect(writeText).toHaveBeenCalledExactlyOnceWith(ADDRESS);
        expect(screen.getByRole('status').textContent).toBe('Gekopieerd');
    });

    it('selects the link when copying is refused', async () => {
        writeText.mockRejectedValue(new Error('Not allowed'));
        await pressCopy();
        expect(window.getSelection()?.toString()).toBe(ADDRESS);
        expect(screen.getByRole('status').textContent).toBe('Geselecteerd');
    });

    it('prints the page', () => {
        fireEvent.click(screen.getByRole('button', { name: 'Pagina printen' }));
        expect(print).toHaveBeenCalledOnce();
    });
});
