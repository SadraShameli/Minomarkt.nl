import { MOTION_QUERY } from '~/scripts/utils';

enum LoupeSelector {
    Opening = '.mino-opening',
    Drawing = '[data-mino-loupe]',
    Glass = '[data-mino-loupe-glass]',
    Image = '[data-mino-loupe-image]',
}

interface Point {
    x: number;
    y: number;
}

const MAGNIFICATION = 1.7;
const EASE = 0.06;
const START: Point = { x: 150, y: -170 };
const LENS: Point = { x: 156, y: 286 };
const DRIFT: Point = { x: 85, y: -95 };
const DRIFT_REACH = 105;
const FIRST_REST = 1500;
const REST_AFTER_MOUSE = 2500;
const AWAKE = 6000;
const CALMING = 0.02;
const STILL = 0.5;
const LEFT_EDGE = -20;

function clamp(value: number, lowest: number, highest: number): number {
    return Math.min(highest, Math.max(lowest, value));
}

class Loupe {
    private readonly position = { ...START };

    private target: Point = { x: 0, y: 0 };

    private driftsFrom = performance.now() + FIRST_REST;

    private calmFrom = 0;

    private reach = DRIFT_REACH;

    private frame = 0;

    public constructor(
        opening: HTMLElement,
        private readonly drawing: SVGSVGElement,
        private readonly glass: SVGElement,
        private readonly image: SVGElement,
    ) {
        new IntersectionObserver(([entry]) => {
            if (entry?.isIntersecting === true) {
                this.wake();
            } else {
                cancelAnimationFrame(this.frame);
                this.frame = 0;
            }
        }).observe(opening);
        opening.addEventListener('pointermove', (event) => {
            if (event.pointerType === 'mouse') {
                this.follow(event);
            }
        });
    }

    private wake(): void {
        this.calmFrom = performance.now() + AWAKE;
        this.frame ||= requestAnimationFrame((time) => this.move(time));
    }

    private follow({ clientX, clientY }: PointerEvent): void {
        const matrix = this.drawing.getScreenCTM();
        if (!matrix) {
            return;
        }

        const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(
            matrix.inverse(),
        );
        if (x < LEFT_EDGE) {
            return;
        }
        this.target = {
            x: clamp(x - LENS.x, -40, 200),
            y: clamp(y - LENS.y, -200, 60),
        };
        this.driftsFrom = performance.now() + REST_AFTER_MOUSE;
        this.wake();
    }

    private move(now: number): void {
        const isCalming = now > this.calmFrom;
        this.reach += ((isCalming ? 0 : DRIFT_REACH) - this.reach) * CALMING;
        if (now > this.driftsFrom) {
            const time = (now - this.driftsFrom) / 1000;
            this.target = {
                x: DRIFT.x + Math.cos(time * 0.55 + 2.6) * this.reach,
                y: DRIFT.y + Math.sin(time * 0.8 + 1) * this.reach,
            };
        }
        this.position.x += (this.target.x - this.position.x) * EASE;
        this.position.y += (this.target.y - this.position.y) * EASE;
        const { x, y } = this.position;
        this.glass.style.translate = `${x}px ${y}px`;
        this.image.style.translate = `${-x * MAGNIFICATION}px ${-y * MAGNIFICATION}px`;
        const rests =
            isCalming &&
            this.reach < STILL &&
            Math.hypot(this.target.x - x, this.target.y - y) < STILL;
        this.frame = rests
            ? 0
            : requestAnimationFrame((time) => this.move(time));
    }
}

export async function initLoupe(root: HTMLElement): Promise<void> {
    const place = root.querySelector<HTMLElement>(LoupeSelector.Drawing);
    const opening = place?.closest<HTMLElement>(LoupeSelector.Opening);
    if (!place || !opening) {
        return;
    }

    const { default: markup } = await import('~/icons/drawings/loupe.svg?raw');
    place.innerHTML = markup;
    const drawing = place.querySelector('svg');
    const glass = place.querySelector<SVGElement>(LoupeSelector.Glass);
    const image = place.querySelector<SVGElement>(LoupeSelector.Image);
    if (drawing && glass && image && window.matchMedia(MOTION_QUERY).matches) {
        new Loupe(opening, drawing, glass, image);
    }
}
