import { type RefObject, useEffect, useEffectEvent } from 'react';

interface Point {
    readonly x: number;
    readonly y: number;
}

interface Moment extends Point {
    readonly time: number;
}

export interface Pan {
    readonly offset: Point;
    readonly velocity: Point;
}

interface PanSteps {
    readonly onEnd: (event: PointerEvent, pan: Pan) => void;
    readonly onMove: (event: PointerEvent, pan: Pan) => void;
}

const LEAST_DISTANCE = 3;
const SPEED_MS = 100;
const HELD_MS = 200;
const SECOND = 1000;

function momentOf({ pageX, pageY, timeStamp }: PointerEvent): Moment {
    return { time: timeStamp, x: pageX, y: pageY };
}

function startOfSpeed(moments: readonly Moment[], now: number): number {
    const place = moments.findLastIndex(({ time }) => now - time > SPEED_MS);
    const isHeldFirst =
        place === 0 &&
        moments.length > 2 &&
        now - (moments[0]?.time ?? now) > HELD_MS;

    return isHeldFirst ? 1 : Math.max(0, place);
}

export function velocityOf(moments: readonly Moment[]): Point {
    const last = moments.at(-1);
    const first = last && moments[startOfSpeed(moments, last.time)];
    if (!first || last.time === first.time) {
        return { x: 0, y: 0 };
    }
    const seconds = (last.time - first.time) / SECOND;

    return {
        x: (last.x - first.x) / seconds,
        y: (last.y - first.y) / seconds,
    };
}

function mayPan({ button, isPrimary, pointerType }: PointerEvent): boolean {
    return pointerType === 'mouse' ? button === 0 : isPrimary;
}

function followPointer(
    pressed: PointerEvent,
    { onEnd, onMove }: PanSteps,
): () => void {
    const start = momentOf(pressed);
    const moments = [start];
    const ended = new AbortController();
    const options = { capture: true, passive: true, signal: ended.signal };
    let last = start;

    const panNow = (): Pan => ({
        offset: { x: last.x - start.x, y: last.y - start.y },
        velocity: velocityOf(moments),
    });
    const move = (event: PointerEvent): void => {
        if (event.pointerId !== pressed.pointerId) {
            return;
        }
        last = momentOf(event);
        const isStarted = moments.length > 1;
        const distance = Math.hypot(last.x - start.x, last.y - start.y);
        if (isStarted || distance >= LEAST_DISTANCE) {
            moments.push(last);
            onMove(event, panNow());
        }
    };
    const end = (event: PointerEvent): void => {
        if (event.pointerId !== pressed.pointerId) {
            return;
        }
        ended.abort();
        if (moments.length > 1) {
            if (event.type === 'pointerup') {
                last = momentOf(event);
            }
            onEnd(event, panNow());
        }
    };
    window.addEventListener('pointermove', move, options);
    window.addEventListener('pointerup', end, options);
    window.addEventListener('pointercancel', end, options);

    return () => ended.abort();
}

export function usePan(
    area: RefObject<HTMLElement | null>,
    { onEnd, onMove }: PanSteps,
): void {
    const move = useEffectEvent(onMove);
    const end = useEffectEvent(onEnd);

    useEffect(() => {
        const element = area.current;
        if (!element) {
            return;
        }
        let stop: (() => void) | null = null;
        const press = (event: PointerEvent): void => {
            if (mayPan(event)) {
                stop?.();
                stop = followPointer(event, {
                    onEnd: (ended, pan) => end(ended, pan),
                    onMove: (moved, pan) => move(moved, pan),
                });
            }
        };
        element.addEventListener('pointerdown', press);

        return () => {
            element.removeEventListener('pointerdown', press);
            stop?.();
        };
    }, [area]);
}
