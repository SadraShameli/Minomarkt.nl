import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MovingTiles } from '~/features/menu/packages/moving-tiles';

const { hasReducedMotion, play } = vi.hoisted(() => ({
    hasReducedMotion: vi.fn(),
    play: vi.fn(),
}));

vi.mock('~/components/motion/effects', () => ({ play }));
vi.mock('~/components/motion/reduced', () => ({ hasReducedMotion }));

const WIDTH = 100;
const FADE = [{ opacity: 0 }, {}];
const MOVE = { delay: 0, duration: 600 };

function tilesOf(names: readonly string[]) {
    return names.map((name) => ({ className: '', content: name, id: name }));
}

async function change(
    before: readonly string[],
    after: readonly string[],
): Promise<void> {
    const { rerender } = render(<MovingTiles tiles={tilesOf(before)} />);
    expect(play).not.toHaveBeenCalled();
    await act(async () => {
        rerender(<MovingTiles tiles={tilesOf(after)} />);
        await Promise.resolve();
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    hasReducedMotion.mockReturnValue(false);
    play.mockImplementation(() => ({ id: '' }));
    Element.prototype.getAnimations = () => [];
    Element.prototype.getBoundingClientRect = function measure() {
        const staying = [...(this.parentElement?.children ?? [])].filter(
            (tile) => !tile.hasAttribute('inert'),
        );
        return new DOMRect(staying.indexOf(this) * WIDTH, 0, WIDTH, WIDTH);
    };
});

describe('MovingTiles', () => {
    it('glides the tiles that stay to their new place', async () => {
        await change(['Feest', 'Lunch', 'Familie'], ['Lunch', 'Familie']);
        expect(play.mock.calls).toEqual([
            [screen.getByText('Lunch'), [{ translate: '100px 0px' }, {}], MOVE],
            [
                screen.getByText('Familie'),
                [{ translate: '100px 0px' }, {}],
                MOVE,
            ],
        ]);
        expect(screen.queryByText('Feest')).toBeNull();
    });

    it('fades in only the tile that is new', async () => {
        await change(['Lunch'], ['Lunch', 'Familie']);
        expect(play.mock.calls).toEqual([
            [screen.getByText('Familie'), FADE, MOVE],
        ]);
    });

    it('stands still with reduced motion', async () => {
        hasReducedMotion.mockReturnValue(true);
        await change(['Feest', 'Lunch'], ['Lunch', 'Familie']);
        expect(play).not.toHaveBeenCalled();
        expect(screen.getByText('Familie')).toBeDefined();
    });
});
