import { act, render, screen } from '@testing-library/react';
import { AnimatePresence } from 'motion/react';
import { useRef } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import { useHasChanged, useLeaving } from '~/components/motion/presence';

let movements: { readonly finished: Promise<void> }[] = [];

function Part() {
    const part = useRef<HTMLParagraphElement>(null);
    const isLeaving = useLeaving(part);

    return <p ref={part}>{isLeaving ? 'gaat' : 'staat'}</p>;
}

function Place({ isShown }: { readonly isShown: boolean }) {
    return <AnimatePresence>{isShown && <Part key="part" />}</AnimatePresence>;
}

function Changed({ value }: { readonly value: string }) {
    return <p>{useHasChanged(value) ? 'anders' : 'eerste'}</p>;
}

beforeEach(() => {
    movements = [];
    Element.prototype.getAnimations = () => movements as unknown as Animation[];
});

describe('useLeaving', () => {
    it('keeps a part until its movement has ended', async () => {
        const { promise, resolve }: PromiseWithResolvers<void> =
            Promise.withResolvers();
        const { rerender } = render(<Place isShown />);
        expect(screen.getByText('staat')).toBeDefined();
        movements = [{ finished: promise }];
        rerender(<Place isShown={false} />);
        await act(async () => {
            await Promise.resolve();
        });
        expect(screen.getByText('gaat')).toBeDefined();
        await act(async () => {
            resolve();
            await promise;
        });
        expect(screen.queryByText('gaat')).toBeNull();
    });

    it('removes a part at once when nothing moves', async () => {
        const { rerender } = render(<Place isShown />);
        await act(async () => {
            rerender(<Place isShown={false} />);
            await Promise.resolve();
        });
        expect(screen.queryByText('gaat')).toBeNull();
    });

    it('keeps a part that comes back while it leaves', async () => {
        const { promise, reject }: PromiseWithResolvers<void> =
            Promise.withResolvers();
        const { rerender } = render(<Place isShown />);
        movements = [{ finished: promise }];
        rerender(<Place isShown={false} />);
        rerender(<Place isShown />);
        await act(async () => {
            reject(new Error('cancelled'));
            await Promise.resolve();
        });
        expect(screen.getByText('staat')).toBeDefined();
    });
});

describe('useHasChanged', () => {
    it('stays true, also when the first value comes back', () => {
        const { rerender } = render(<Changed value="pizza" />);
        expect(screen.getByText('eerste')).toBeDefined();
        rerender(<Changed value="burger" />);
        expect(screen.getByText('anders')).toBeDefined();
        rerender(<Changed value="pizza" />);
        expect(screen.getByText('anders')).toBeDefined();
    });
});
