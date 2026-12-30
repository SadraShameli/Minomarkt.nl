'use client';

import { type ComponentProps, useEffect, useRef } from 'react';

import { hasReducedMotion } from './reduced';

const PULL = 0.018;
const PULL_STEP = 0.004;
const SLOWS_DOWN = 0.94;
const AT_REST = 0.004;
const LONGEST_SCROLL = 40;
const FASTEST_MOUSE = 20;
const OF_SCROLL = 0.0011;
const OF_MOUSE = 0.0035;
const FIRST_SWINGS = [2.4, -1.8, 2] as const;
const DIFFERENT = FIRST_SWINGS.length;

interface Hanging {
    angle: number;
    readonly part: HTMLElement;
    readonly pull: number;
    speed: number;
}

function within(value: number, most: number): number {
    return Math.min(most, Math.max(-most, value));
}

function hang(part: HTMLElement, place: number): Hanging {
    const kind = place % DIFFERENT;
    return {
        angle: FIRST_SWINGS[kind] ?? 0,
        part,
        pull: PULL + kind * PULL_STEP,
        speed: 0,
    };
}

function startSwinging(area: HTMLElement): () => void {
    const parts = [...area.querySelectorAll<HTMLElement>('[data-swings]')];
    const hanging = parts.map(hang);
    const left = new AbortController();
    let frame = 0;
    let lastScroll = window.scrollY;

    const swing = (): void => {
        for (const one of hanging) {
            one.speed = (one.speed - one.angle * one.pull) * SLOWS_DOWN;
            one.angle += one.speed;
            one.part.style.rotate = `${one.angle.toFixed(3)}deg`;
        }
        const isMoving = hanging.some(
            ({ angle, speed }) => Math.abs(angle) + Math.abs(speed) > AT_REST,
        );
        frame = isMoving ? window.requestAnimationFrame(swing) : 0;
    };
    const push = (): void => {
        frame ||= window.requestAnimationFrame(swing);
    };

    window.addEventListener(
        'scroll',
        () => {
            const moved = within(window.scrollY - lastScroll, LONGEST_SCROLL);
            lastScroll = window.scrollY;
            for (const [place, one] of hanging.entries()) {
                one.speed += moved * OF_SCROLL * (place % 2 === 0 ? -1 : 1);
            }
            push();
        },
        { passive: true, signal: left.signal },
    );
    for (const one of hanging) {
        one.part.addEventListener(
            'pointermove',
            ({ buttons, movementX, pointerType }) => {
                if (pointerType === 'mouse' && buttons === 0) {
                    one.speed -= within(movementX, FASTEST_MOUSE) * OF_MOUSE;
                    push();
                }
            },
            { signal: left.signal },
        );
    }
    push();

    return () => {
        left.abort();
        window.cancelAnimationFrame(frame);
    };
}

export function Swinging(props: ComponentProps<'div'>) {
    const area = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const element = area.current;
        if (!element || hasReducedMotion()) {
            return undefined;
        }
        let stop: (() => void) | null = null;
        const seen = new IntersectionObserver(([entry]) => {
            stop?.();
            stop = entry?.isIntersecting ? startSwinging(element) : null;
        });
        seen.observe(element);
        return () => {
            seen.disconnect();
            stop?.();
        };
    }, []);

    return <div {...props} ref={area} />;
}
