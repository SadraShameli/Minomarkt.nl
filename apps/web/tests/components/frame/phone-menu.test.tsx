import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { PhoneMenuWindowProps } from '~/components/frame/phone-menu-window';

const { file, showMissingPart } = vi.hoisted(() => ({
    file: { isAsked: false, isGone: false },
    showMissingPart: vi.fn(),
}));

vi.mock('~/components/messages', () => ({ showMissingPart }));

function openFile() {
    file.isAsked = true;
    if (file.isGone) {
        throw new Error('Offline');
    }
    return {
        PhoneMenuWindow: ({ id, isOpen }: PhoneMenuWindowProps) =>
            isOpen ? (
                <div aria-label="Menu" id={id} role="dialog">
                    <a href="/menu/">Het menu</a>
                </div>
            ) : null,
    };
}

let isNarrow = true;

async function show(): Promise<void> {
    const { PhoneMenu } = await import('~/components/frame/phone-menu');

    function Header() {
        const [isOpen, setOpen] = useState(false);
        return (
            <>
                <a href="/winkelmandje/">Winkelmandje</a>
                <PhoneMenu
                    account="Account"
                    contactUrl="/contact/"
                    isOpen={isOpen}
                    items={[]}
                    onOpenChange={setOpen}
                />
            </>
        );
    }

    render(<Header />);
}

const button = () => screen.getByRole('button');
const settle = () => act(() => vi.dynamicImportSettled());

beforeEach(() => {
    vi.resetModules();
    vi.doMock('~/components/frame/phone-menu-window', openFile);
    file.isAsked = false;
    file.isGone = false;
    isNarrow = true;
    vi.stubGlobal('reportError', vi.fn());
    vi.stubGlobal('matchMedia', () => ({
        addEventListener: vi.fn(),
        matches: isNarrow,
        removeEventListener: vi.fn(),
    }));
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

it('is loaded on a narrow screen before anybody presses', async () => {
    await show();
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(button().getAttribute('aria-haspopup')).toBe('dialog');
    await settle();
    expect(file.isAsked).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
});

it('is never loaded on a wide screen', async () => {
    isNarrow = false;
    await show();
    await settle();
    expect(file.isAsked).toBe(false);
});

it('keeps a press that comes before the window is there', async () => {
    await show();
    fireEvent.click(button());
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(button());
    await settle();
    const menu = screen.getByRole('dialog', { name: 'Menu' });
    expect(button().getAttribute('aria-controls')).toBe(menu.id);
    fireEvent.click(button());
    expect(screen.queryByRole('dialog')).toBeNull();
});

it('closes when the focus goes past the menu, not into it', async () => {
    await show();
    await settle();
    fireEvent.click(button());
    fireEvent.blur(button(), {
        relatedTarget: screen.getByRole('link', { name: 'Het menu' }),
    });
    expect(screen.getByRole('dialog')).toBeDefined();
    fireEvent.blur(button(), {
        relatedTarget: screen.getByRole('link', { name: 'Winkelmandje' }),
    });
    expect(screen.queryByRole('dialog')).toBeNull();
});

it('closes and says so when the window does not load', async () => {
    file.isGone = true;
    await show();
    fireEvent.click(button());
    await settle();
    await vi.waitFor(() => {
        expect(showMissingPart).toHaveBeenCalled();
    });
    expect(button().getAttribute('aria-expanded')).toBe('false');
});
