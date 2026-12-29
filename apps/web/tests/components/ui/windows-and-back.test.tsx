import { isAtWindow } from '@minomarkt/web/tests/at-window';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { Activity, type ReactNode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmDialog } from '~/components/confirm-dialog';
import { LeftPage } from '~/components/frame/left-page';
import { Dialog, DialogContent } from '~/components/ui/dialog';
import { Drawer, DrawerContent } from '~/components/ui/drawer';
import { Sheet, SheetContent } from '~/components/ui/sheet';

const PAGE = '/menu/';
const NEXT = '/contact/';
const CROSS = 'Sluiten';

const place = vi.hoisted(() => ({ segment: '' }));

vi.mock('next/navigation', async (original) => ({
    ...(await original<object>()),
    useSelectedLayoutSegment: () => place.segment,
}));

interface WindowProps {
    readonly children: ReactNode;
    readonly isOpen: boolean;
    readonly onClose: () => void;
}

const WINDOWS: Readonly<Record<string, (props: WindowProps) => ReactNode>> = {
    dialog: ({ children, isOpen, onClose }) => (
        <Dialog onOpenChange={onClose} open={isOpen}>
            <DialogContent>{children}</DialogContent>
        </Dialog>
    ),
    drawer: ({ children, isOpen, onClose }) => (
        <Drawer onOpenChange={onClose} open={isOpen}>
            <DrawerContent>{children}</DrawerContent>
        </Drawer>
    ),
    question: ({ children, isOpen, onClose }) => (
        <ConfirmDialog
            cancelLabel={CROSS}
            confirmLabel="Ja"
            description="Zeker?"
            onClose={onClose}
            onConfirm={onClose}
            open={isOpen}
            title="Vraag"
        >
            {children}
        </ConfirmDialog>
    ),
    sheet: ({ children, isOpen, onClose }) => (
        <Sheet onOpenChange={onClose} open={isOpen}>
            <SheetContent>{children}</SheetContent>
        </Sheet>
    ),
};

function Opened({ name }: { readonly name: string }) {
    const [isOpen, setIsOpen] = useState(true);
    const close = (): void => setIsOpen(false);
    const Window = WINDOWS[name];

    return (
        Window && (
            <Window isOpen={isOpen} onClose={close}>
                <button onClick={close} type="button">
                    Bestellen
                </button>
                <button
                    onClick={() => {
                        window.history.pushState({}, '', NEXT);
                        close();
                    }}
                    type="button"
                >
                    Verder
                </button>
                <button
                    onClick={() => {
                        close();
                        window.setTimeout(() => {
                            window.history.pushState({}, '', NEXT);
                        }, 0);
                    }}
                    type="button"
                >
                    Eerst dicht
                </button>
            </Window>
        )
    );
}

function press(label: string): void {
    const [button] = screen.getAllByRole('button', { name: label });
    fireEvent.click(button ?? document.body);
}

const WAYS_TO_CLOSE: Readonly<Record<string, () => void>> = {
    Escape: () => {
        fireEvent.keyDown(screen.getByRole('button', { name: 'Bestellen' }), {
            key: 'Escape',
        });
    },
    ordering: () => {
        press('Bestellen');
        window.history.replaceState({ page: 'menu' }, '', PAGE);
    },
    'the cross': () => press(CROSS),
};

const back = vi.fn<() => void>();
const router = vi.fn<() => void>();

beforeEach(() => {
    window.history.pushState({ page: 'before' }, '', '/');
    window.history.pushState({ page: 'menu' }, '', PAGE);
    const goBack = window.history.back.bind(window.history);
    back.mockReset().mockImplementation(goBack);
    vi.spyOn(window.history, 'back').mockImplementation(back);
    router.mockReset();
    window.addEventListener('popstate', router);
});

afterEach(async () => {
    cleanup();
    await waitFor(() => expect(isAtWindow()).toBe(false));
    window.removeEventListener('popstate', router);
    vi.restoreAllMocks();
});

describe.each(Object.keys(WINDOWS))('the history after a %s', (name) => {
    it.each(Object.entries(WAYS_TO_CLOSE))(
        'goes back once when it closes by %s',
        async (_way, close) => {
            render(<Opened name={name} />);
            expect(isAtWindow()).toBe(true);
            close();
            await waitFor(() => expect(isAtWindow()).toBe(false));
            expect(back).toHaveBeenCalledOnce();
            expect(router).not.toHaveBeenCalled();
            expect(window.location.pathname).toBe(PAGE);
        },
    );

    it('goes no step further than the back button itself', async () => {
        render(<Opened name={name} />);
        await act(async () => {
            window.history.go(-1);
        });
        await waitFor(() => expect(isAtWindow()).toBe(false));
        expect(back).not.toHaveBeenCalled();
        expect(router).not.toHaveBeenCalled();
        expect(window.location.pathname).toBe(PAGE);
    });

    it('is not told to the router when a link closes the window first', async () => {
        render(<Opened name={name} />);
        press('Eerst dicht');
        await waitFor(() => expect(window.location.pathname).toBe(NEXT));
        await waitFor(() => expect(isAtWindow()).toBe(false));
        expect(back).toHaveBeenCalledOnce();
        expect(router).not.toHaveBeenCalled();
        await act(async () => {
            window.history.go(-1);
        });
        expect(router).toHaveBeenCalledOnce();
        expect(window.location.pathname).toBe(PAGE);
    });

    it('does not go back when a link inside opens a page', () => {
        render(<Opened name={name} />);
        press('Verder');
        expect(back).not.toHaveBeenCalled();
        expect(window.location.pathname).toBe(NEXT);
        expect(isAtWindow()).toBe(false);
    });

    it('does not go back when its page is left and kept hidden', () => {
        const pageWith = (mode: 'hidden' | 'visible') => (
            <Activity mode={mode}>
                <LeftPage>
                    <Opened name={name} />
                </LeftPage>
            </Activity>
        );
        place.segment = 'menu';
        const { rerender } = render(pageWith('visible'));
        place.segment = 'contact';
        window.history.pushState({}, '', NEXT);
        rerender(pageWith('hidden'));
        expect(back).not.toHaveBeenCalled();
        expect(window.location.pathname).toBe(NEXT);
        expect(isAtWindow()).toBe(false);
    });
});
