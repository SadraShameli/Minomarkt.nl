import { withMessages } from '@minomarkt/web/tests/with-messages';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { DrawingName } from '~/components/drawings/names';
import type { DishGroup, HomeDish } from '~/views/home/dish-groups';
import { DishShow } from '~/views/home/dishes/dish-show';

vi.mock('~/views/home/dishes/dish-counter', () => ({
    DishCounter: () => null,
}));
vi.mock('~/views/home/dishes/dish-dots', () => ({ DishDots: () => null }));
vi.mock('~/views/home/dishes/dish-slide', () => ({
    DishSlide: ({ dish, isCurrent }: { dish: HomeDish; isCurrent: boolean }) =>
        isCurrent ? <p data-testid="current">{dish.id}</p> : null,
}));

const group: DishGroup = {
    address: null,
    dishes: ['a', 'b', 'c'].map((id) => ({ id, name: id }) as HomeDish),
    drawing: DrawingName.Bag,
    key: 'favourites',
    name: 'Favorieten',
};

function current(): string | null {
    return screen.getByTestId('current').textContent;
}

function pull(from: number, to: number): void {
    const stage = screen.getByRole('region');
    for (const [type, x] of [
        ['pointerdown', from],
        ['pointermove', to],
        ['pointerup', to],
    ] as const) {
        const event = new PointerEvent(type, {
            bubbles: true,
            isPrimary: true,
            pointerId: 1,
            pointerType: 'touch',
        });
        Object.defineProperties(event, {
            pageX: { value: x },
            pageY: { value: 0 },
        });
        fireEvent(type === 'pointerdown' ? stage : window, event);
    }
}

beforeEach(() => {
    render(
        withMessages(
            'nl',
            <DishShow
                depositMode="off"
                drawings={[]}
                groups={[group]}
                id="dishes"
                title="Eten"
            />,
        ),
    );
});

it('takes a press of the keyboard after a pull, but not the click of the pull', () => {
    pull(200, 100);
    expect(current()).toBe('b');
    const next = screen.getByRole('button', { name: 'Volgend gerecht' });
    fireEvent.click(next, { detail: 1 });
    expect(current()).toBe('b');
    fireEvent.click(next, { detail: 0 });
    expect(current()).toBe('c');
});

it('leaves an arrow with a help key to the browser', () => {
    const stage = screen.getByRole('region');
    fireEvent.keyDown(stage, { altKey: true, key: 'ArrowRight' });
    expect(current()).toBe('a');
    fireEvent.keyDown(stage, { key: 'ArrowRight' });
    expect(current()).toBe('b');
});

it('goes one dish on for a push on the trackpad', () => {
    const stage = screen.getByRole('region');
    fireEvent.wheel(stage, { deltaX: 40, deltaY: 0 });
    expect(current()).toBe('a');
    fireEvent.wheel(stage, { deltaX: 40, deltaY: 0 });
    expect(current()).toBe('b');
    fireEvent.wheel(stage, { deltaX: 90, deltaY: 0 });
    expect(current()).toBe('b');
});
