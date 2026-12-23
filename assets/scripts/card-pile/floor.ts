import { MOTION_QUERY } from '~/scripts/utils';

const PROPERTY = '--pile-floor';
const REST_PROPERTY = '--pile-rest';
const MOVES = [
    'scroll',
    'resize',
    'transitionrun',
    'transitionend',
    'animationend',
    'click',
];
const SLIDE = { duration: 400, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };

const RESIZING = /height|width|margin|padding|grid|gap|inset|^(top|bottom)$/;

interface Watch {
    parts?: string;
    signal?: AbortSignal;
}

function concerns(event: Event, parts: string): boolean {
    const { target } = event;
    if (event instanceof TransitionEvent) {
        if (RESIZING.test(event.propertyName)) {
            return true;
        }
    } else if (!(event instanceof AnimationEvent)) {
        return true;
    }

    return (
        !(target instanceof Element) ||
        target.closest(parts) !== null ||
        target.querySelector(parts) !== null
    );
}

export function onLayoutMove(
    run: () => void,
    { parts, signal }: Watch = {},
): void {
    const move = (event: Event): void => {
        if (parts === undefined || concerns(event, parts)) {
            run();
        }
    };
    for (const type of MOVES) {
        window.addEventListener(type, move, {
            capture: true,
            passive: true,
            ...(signal ? { signal } : {}),
        });
    }
}

export class Floor {
    private height = 0;

    private slide: Animation | null = null;

    public constructor(
        private readonly element: HTMLElement,
        private readonly moved: () => void,
    ) {}

    public get current(): number {
        return Math.max(this.height, this.rest);
    }

    public get rest(): number {
        return (
            parseFloat(
                getComputedStyle(this.element).getPropertyValue(REST_PROPERTY),
            ) || 0
        );
    }

    private get bottom(): number {
        return this.element.getBoundingClientRect().bottom;
    }

    public stand(height: number, mayGlide: boolean): void {
        const goal = Math.round(height);
        if (goal === this.height) {
            return;
        }
        const glides = mayGlide && window.matchMedia(MOTION_QUERY).matches;
        const old = glides ? this.bottom : 0;
        this.height = goal;
        this.slide?.cancel();
        this.element.style.setProperty(PROPERTY, `${goal}px`);
        this.moved();
        const distance = glides ? old - this.bottom : 0;
        if (distance !== 0) {
            this.slide = this.element.animate(
                { translate: [`0 ${distance}px`, '0 0'] },
                SLIDE,
            );
            this.slide.onfinish = this.moved;
        }
    }
}
