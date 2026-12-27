import { render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type Pan, usePan, velocityOf } from '~/lib/use-pan';

const onEnd = vi.fn<(event: PointerEvent, pan: Pan) => void>();
const onMove = vi.fn<(event: PointerEvent, pan: Pan) => void>();

function Area() {
    const area = useRef<HTMLDivElement>(null);
    usePan(area, { onEnd, onMove });

    return (
        <div ref={area}>
            <p>Kaart</p>
        </div>
    );
}

function send(
    type: string,
    x: number,
    { isPrimary = true, pointerId = 1 } = {},
): void {
    const event = new PointerEvent(type, {
        bubbles: true,
        isPrimary,
        pointerId,
        pointerType: 'touch',
    });
    Object.defineProperties(event, {
        pageX: { value: x },
        pageY: { value: 0 },
    });
    const target = type === 'pointerdown' ? screen.getByText('Kaart') : window;
    target.dispatchEvent(event);
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe('usePan', () => {
    it('starts after three pixels and tells the distance', () => {
        render(<Area />);
        send('pointerdown', 100);
        send('pointermove', 102);
        expect(onMove).not.toHaveBeenCalled();
        send('pointermove', 110);
        expect(onMove.mock.lastCall?.[1].offset).toEqual({ x: 10, y: 0 });
        send('pointerup', 130);
        expect(onEnd.mock.lastCall?.[1].offset).toEqual({ x: 30, y: 0 });
        send('pointermove', 150);
        expect(onMove).toHaveBeenCalledOnce();
    });

    it('is not a pan when the finger stays in place', () => {
        render(<Area />);
        send('pointerdown', 100);
        send('pointerup', 100);
        expect(onEnd).not.toHaveBeenCalled();
    });

    it('listens to the first finger only', () => {
        render(<Area />);
        send('pointerdown', 100, { isPrimary: false, pointerId: 2 });
        send('pointermove', 150, { isPrimary: false, pointerId: 2 });
        expect(onMove).not.toHaveBeenCalled();
        send('pointerdown', 100);
        send('pointermove', 150, { pointerId: 2 });
        expect(onMove).not.toHaveBeenCalled();
    });

    it('ends when the browser takes the finger over', () => {
        render(<Area />);
        send('pointerdown', 100);
        send('pointermove', 120);
        send('pointercancel', 0);
        expect(onEnd.mock.lastCall?.[0].type).toBe('pointercancel');
        expect(onEnd.mock.lastCall?.[1].offset).toEqual({ x: 20, y: 0 });
    });
});

describe('velocityOf', () => {
    it.each([
        ['nothing moved', [[0, 0]], 0],
        [
            'a short flick',
            [
                [0, 0],
                [50, 25],
            ],
            500,
        ],
        [
            'the last 100 ms',
            [
                [0, 0],
                [50, 100],
                [100, 100],
                [160, 160],
            ],
            545,
        ],
        [
            'a flick after holding',
            [
                [0, 0],
                [900, 5],
                [950, 55],
            ],
            1000,
        ],
    ])('%s', (_, moments, speed) => {
        const { x } = velocityOf(
            moments.map(([time = 0, place = 0]) => ({ time, x: place, y: 0 })),
        );
        expect(Math.round(x)).toBe(speed);
    });
});
