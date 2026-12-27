import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UnderDome } from '~/views/catering/dome';

const { hasReducedMotion } = vi.hoisted(() => ({
    hasReducedMotion: vi.fn(),
}));

vi.mock('~/components/motion/reduced', () => ({ hasReducedMotion }));

type Look = (entries: object[]) => void;

let look: Look | null = null;
let finish: (() => void) | null = null;

function see(share: number, top: number): void {
    act(() => {
        look?.([
            {
                boundingClientRect: { top },
                intersectionRatio: share,
                isIntersecting: share > 0,
            },
        ]);
    });
}

function show() {
    const { container } = render(
        <UnderDome place={0}>
            <p>Gerecht</p>
        </UnderDome>,
    );
    return () => container.querySelector('[data-slot="dome"]');
}

beforeEach(() => {
    look = null;
    finish = null;
    hasReducedMotion.mockReturnValue(false);
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            public readonly observe = vi.fn();

            public constructor(callback: Look) {
                look = callback;
            }

            public disconnect(): void {
                look = null;
            }
        },
    );
    Element.prototype.animate = vi.fn(
        () =>
            ({
                addEventListener: (_name: string, done: () => void) => {
                    finish = done;
                },
                cancel: vi.fn(),
            }) as unknown as Animation,
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('UnderDome', () => {
    it('leaves a dish open that is in view at the start', () => {
        const dome = show();
        see(1, 100);
        expect(dome()).toBeNull();
    });

    it('covers a dish below the screen and lifts the dome in view', () => {
        const dome = show();
        see(0, 900);
        expect(dome()).not.toBeNull();
        see(0.2, 700);
        expect(finish).toBeNull();
        see(0.35, 600);
        expect(finish).not.toBeNull();
        act(() => finish?.());
        expect(dome()).toBeNull();
    });

    it('does not cover a dish that was scrolled past', () => {
        const dome = show();
        see(0, -400);
        expect(dome()).toBeNull();
    });

    it('has no dome when movement is reduced', () => {
        hasReducedMotion.mockReturnValue(true);
        const dome = show();
        expect(look).toBeNull();
        expect(dome()).toBeNull();
    });
});
