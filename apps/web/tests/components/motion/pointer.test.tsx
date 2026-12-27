import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useMouseArrival } from '~/components/motion/pointer';

const arrive = vi.fn();
let isReduced = false;

function Area() {
    const area = useRef<HTMLDivElement>(null);
    useMouseArrival(area, arrive);

    return <div data-testid="area" ref={area} />;
}

function point(
    target: EventTarget,
    type: string,
    clientX: number,
    pointerType = 'mouse',
): void {
    target.dispatchEvent(
        new PointerEvent(type, { clientX, clientY: 10, pointerType }),
    );
}

function renderArea(): HTMLElement {
    const area = render(<Area />).getByTestId('area');
    point(document, 'pointermove', 10);

    return area;
}

beforeEach(() => {
    isReduced = false;
    vi.stubGlobal('matchMedia', () => ({ matches: isReduced }));
});

afterEach(() => {
    cleanup();
    arrive.mockReset();
    vi.unstubAllGlobals();
});

it('tells when a mouse comes in', () => {
    point(renderArea(), 'pointerenter', 40);
    expect(arrive).toHaveBeenCalledOnce();
});

it('ignores a page that scrolls under a still mouse', () => {
    point(renderArea(), 'pointerenter', 10);
    expect(arrive).not.toHaveBeenCalled();
});

it('ignores touch', () => {
    point(renderArea(), 'pointerenter', 40, 'touch');
    expect(arrive).not.toHaveBeenCalled();
});

it('stays calm with reduced motion', () => {
    isReduced = true;
    point(renderArea(), 'pointerenter', 40);
    expect(arrive).not.toHaveBeenCalled();
});
