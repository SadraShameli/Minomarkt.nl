import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GlidingMarker } from '~/components/motion/gliding-marker';

const { hasReducedMotion, play } = vi.hoisted(() => ({
    hasReducedMotion: vi.fn(),
    play: vi.fn(),
}));

vi.mock('~/components/motion/effects', () => ({ play }));
vi.mock('~/components/motion/reduced', () => ({ hasReducedMotion }));

const LISTS: Readonly<Record<string, DOMRect>> = {
    first: new DOMRect(110, 20, 80, 48),
    second: new DOMRect(210, 20, 120, 48),
};

function List({ chosen }: { readonly chosen: string }) {
    return (
        <nav>
            {Object.keys(LISTS).map((link) => (
                <a data-link={link} href={`/${link}/`} key={link}>
                    {link === chosen && <GlidingMarker name="list" />}
                </a>
            ))}
        </nav>
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    hasReducedMotion.mockReturnValue(false);
    Element.prototype.getBoundingClientRect = function measure() {
        const link = this.closest('[data-link]')?.getAttribute('data-link');
        return LISTS[link ?? ''] ?? new DOMRect(10, 10, 400, 68);
    };
});

describe('GlidingMarker', () => {
    it('glides from the link it leaves to the new one', () => {
        const { rerender } = render(<List chosen="first" />);
        expect(play).not.toHaveBeenCalled();
        rerender(<List chosen="second" />);
        expect(play).toHaveBeenCalledExactlyOnceWith(
            expect.any(HTMLElement),
            [{ inset: '0px 140px 0px -100px' }, { inset: '0px' }],
            { delay: 0, duration: 400 },
        );
    });

    it('stops its glide when it leaves', () => {
        const cancel = vi.fn();
        play.mockReturnValue({ cancel });
        const { rerender } = render(<List chosen="first" />);
        rerender(<List chosen="second" />);
        expect(cancel).not.toHaveBeenCalled();
        rerender(<List chosen="first" />);
        expect(cancel).toHaveBeenCalledOnce();
    });

    it('glides when a new list replaces the old one', () => {
        const { rerender } = render(<List chosen="first" key="old" />);
        rerender(<List chosen="second" key="new" />);
        expect(play).toHaveBeenCalledOnce();
    });

    it('stands at its place when the old list was gone before', async () => {
        render(<List chosen="first" />).unmount();
        await Promise.resolve();
        render(<List chosen="second" />);
        expect(play).not.toHaveBeenCalled();
    });

    it('stands at its place with reduced motion', () => {
        hasReducedMotion.mockReturnValue(true);
        const { rerender } = render(<List chosen="first" />);
        rerender(<List chosen="second" />);
        expect(play).not.toHaveBeenCalled();
    });
});
