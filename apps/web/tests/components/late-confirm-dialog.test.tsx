import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { file, showMissingPart } = vi.hoisted(() => ({
    file: { isGone: false },
    showMissingPart: vi.fn(),
}));

vi.mock('~/components/messages', () => ({ showMissingPart }));

function openFile() {
    if (file.isGone) {
        throw new Error('Offline');
    }
    return {
        ConfirmDialog: ({ open, title }: { open: boolean; title: string }) =>
            open ? <div aria-label={title} role="alertdialog" /> : null,
    };
}

const onClose = vi.fn();
const settle = () => act(() => vi.dynamicImportSettled());

async function show(isOpen: boolean): Promise<void> {
    const { LateConfirmDialog } = await import(
        '~/components/late-confirm-dialog'
    );
    render(
        <LateConfirmDialog
            cancelLabel="Terug"
            confirmLabel="Verwijderen"
            description="Dit kun je niet ongedaan maken."
            onClose={onClose}
            onConfirm={vi.fn()}
            open={isOpen}
            title="Verwijderen?"
        />,
    );
}

beforeEach(() => {
    vi.resetModules();
    vi.doMock('~/components/confirm-dialog', openFile);
    file.isGone = false;
    vi.stubGlobal('reportError', vi.fn());
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

it('shows a question that was asked before its window was there', async () => {
    await show(true);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await settle();
    expect(
        await screen.findByRole('alertdialog', { name: 'Verwijderen?' }),
    ).toBeDefined();
    expect(onClose).not.toHaveBeenCalled();
});

it('shows nothing until something is asked', async () => {
    await show(false);
    await settle();
    expect(screen.queryByRole('alertdialog')).toBeNull();
});

it('takes the question back when its window does not load', async () => {
    file.isGone = true;
    await show(true);
    await vi.waitFor(() => {
        expect(onClose).toHaveBeenCalledOnce();
    });
    expect(showMissingPart).toHaveBeenCalledOnce();
});
