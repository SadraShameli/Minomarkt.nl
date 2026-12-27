import { render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, assert, beforeEach, expect, it, vi } from 'vitest';

import { AuthCard, CardPart } from '~/features/account/sign-in/auth-card';

const { hasReducedMotion, play } = vi.hoisted(() => ({
    hasReducedMotion: vi.fn(),
    play: vi.fn(),
}));

vi.mock('~/components/motion/effects', async (load) => ({
    ...(await load<object>()),
    play,
}));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({ children }: PropsWithChildren) => children,
}));
vi.mock('~/components/motion/reduced', () => ({ hasReducedMotion }));

const GLIDE = { delay: 0, duration: 420 };

let resize: () => void = () => undefined;

class FakeObserver {
    public readonly disconnect = vi.fn();
    public readonly observe = vi.fn();

    public constructor(callback: () => void) {
        resize = callback;
    }
}

function place(element: Element, name: string, value: number): void {
    Object.defineProperty(element, name, { configurable: true, value });
}

function show() {
    render(
        <AuthCard>
            <CardPart>Wachtwoord</CardPart>
        </AuthCard>,
    );
    const part = screen.getByText('Wachtwoord');
    const card = part.parentElement;
    const box = card?.querySelector('[data-card-box]');
    assert(card && box);
    return { box, card, part };
}

function stand(card: Element, part: Element, height: number, top: number) {
    place(card, 'offsetHeight', height);
    place(part, 'offsetTop', top);
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', FakeObserver);
    hasReducedMotion.mockReturnValue(false);
    play.mockImplementation(() => ({ id: '' }));
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

it('glides from the height and the places it had', () => {
    const { box, card, part } = show();
    stand(card, part, 300, 100);
    window.dispatchEvent(new Event('resize'));
    stand(card, part, 420, 160);
    resize();
    expect(play).toHaveBeenCalledWith(
        box,
        [{ inset: '0px 0px 120px' }, { inset: '0px' }],
        GLIDE,
    );
    expect(play).toHaveBeenCalledWith(
        part,
        [{ translate: '0px -60px' }, {}],
        GLIDE,
    );
});

it('stands still when the screen itself changes', () => {
    const { card, part } = show();
    stand(card, part, 420, 160);
    window.dispatchEvent(new Event('resize'));
    resize();
    expect(play).not.toHaveBeenCalled();
});

it('stands at its place at once with reduced motion', () => {
    hasReducedMotion.mockReturnValue(true);
    const { card, part } = show();
    stand(card, part, 420, 160);
    resize();
    expect(play).not.toHaveBeenCalled();
});
