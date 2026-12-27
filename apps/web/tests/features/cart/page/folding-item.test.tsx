import { act, render, screen } from '@testing-library/react';
import { AnimatePresence } from 'motion/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FoldingItem } from '~/features/cart/page/folding-item';

interface Movement {
    readonly cancel: () => void;
    readonly finished: Promise<void>;
    onfinish: (() => void) | null;
}

const { hasReducedMotion, play } = vi.hoisted(() => ({
    hasReducedMotion: vi.fn(),
    play: vi.fn(),
}));

vi.mock('~/components/motion/effects', () => ({ play }));
vi.mock('~/components/motion/reduced', () => ({ hasReducedMotion }));

let running: Movement[] = [];
let end: () => void = () => undefined;

function startMovement(): Movement {
    const { promise, resolve }: PromiseWithResolvers<void> =
        Promise.withResolvers();
    end = resolve;
    const movement: Movement = {
        cancel: () => {
            running = [];
        },
        finished: promise,
        onfinish: null,
    };
    running = [movement];
    return movement;
}

function List({ dishes }: { readonly dishes: readonly string[] }) {
    return (
        <ul>
            <AnimatePresence initial={false}>
                {dishes.map((dish) => (
                    <FoldingItem key={dish}>{dish}</FoldingItem>
                ))}
            </AnimatePresence>
        </ul>
    );
}

const heightsOf = (call: number): unknown[] =>
    (play.mock.calls[call]?.[1] as Keyframe[]).map(({ height }) => height);

beforeEach(() => {
    vi.clearAllMocks();
    running = [];
    hasReducedMotion.mockReturnValue(false);
    play.mockImplementation(startMovement);
    Element.prototype.getAnimations = () => running as unknown as Animation[];
});

describe('FoldingItem', () => {
    it('stands still when the list opens', () => {
        render(<List dishes={['Pizza']} />);
        expect(play).not.toHaveBeenCalled();
    });

    it('unfolds what comes in, and shows its edges afterwards', () => {
        const { rerender } = render(<List dishes={['Pizza']} />);
        rerender(<List dishes={['Pizza', 'Wrap']} />);
        const item = screen.getByText('Wrap');
        expect(play).toHaveBeenCalledOnce();
        expect(play.mock.calls[0]?.[0]).toBe(item);
        expect(heightsOf(0)[0]).toBe('0px');
        expect(item.style.overflow).toBe('clip');
        running[0]?.onfinish?.();
        expect(item.style.overflow).toBe('');
    });

    it('folds what goes, and only then takes it away', async () => {
        const { rerender } = render(<List dishes={['Pizza', 'Wrap']} />);
        rerender(<List dishes={['Pizza']} />);
        expect(heightsOf(0).at(-1)).toBe('0px');
        expect(play.mock.calls[0]?.[2]).toMatchObject({ fill: 'forwards' });
        expect(screen.getByText('Wrap')).toBeDefined();
        await act(async () => {
            end();
            await Promise.resolve();
        });
        expect(screen.queryByText('Wrap')).toBeNull();
    });

    it('opens again when it comes back while it folds', () => {
        const { rerender } = render(<List dishes={['Pizza', 'Wrap']} />);
        rerender(<List dishes={['Pizza']} />);
        rerender(<List dishes={['Pizza', 'Wrap']} />);
        expect(play).toHaveBeenCalledTimes(2);
        expect(screen.getByText('Wrap')).toBeDefined();
    });

    it('comes and goes at once with reduced motion', async () => {
        hasReducedMotion.mockReturnValue(true);
        const { rerender } = render(<List dishes={['Pizza']} />);
        rerender(<List dishes={['Pizza', 'Wrap']} />);
        await act(async () => {
            rerender(<List dishes={['Pizza']} />);
            await Promise.resolve();
        });
        expect(play).not.toHaveBeenCalled();
        expect(screen.queryByText('Wrap')).toBeNull();
    });
});
