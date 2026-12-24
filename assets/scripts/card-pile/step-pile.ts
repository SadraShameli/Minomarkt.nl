import type { PiledCard } from './piled-card';

import { Pile } from './pile';
import { FIXED_BARS, HEADER_BAR, roomAround } from './room';
import { followFinger, isSwiped, onSwipe } from './swipe';
import { CLOSE, DELAY, PACE, PILE } from './values';
import { Words } from './words';

const MOUSE_QUERY = '(hover: hover) and (pointer: fine)';
const WORDS_CLASS = 'mino-card-pile__words';

function sheet(isHidden: boolean): HTMLElement {
    const element = document.createElement('div');
    if (isHidden) {
        element.setAttribute('aria-hidden', 'true');
    }

    return element;
}

export class StepPile extends Pile {
    private readonly layers: readonly PiledCard[];

    private readonly listening = new AbortController();

    private readonly sizes = new ResizeObserver(() => this.measure());

    private readonly steps: readonly Words[];

    private avoided = '';

    private top = 0;

    public constructor(
        host: HTMLElement,
        faces: readonly HTMLElement[],
        private readonly avoids: string,
        private readonly onStep: () => void,
    ) {
        super(host, 'steps');
        const front = sheet(false);
        front.append(...faces);
        this.steps = faces.map((face) => {
            face.classList.add(WORDS_CLASS);

            return new Words(face);
        });
        this.layers = [front, ...PILE.behind.map(() => sheet(true))].map(
            (face) => this.wrap(face),
        );
        this.layers.forEach((layer, depth) => layer.jump('position', depth));
        this.mark();
        this.listen();
    }

    public get current(): HTMLElement | undefined {
        return this.steps[this.top]?.element;
    }

    public get position(): number {
        return this.top;
    }

    public land(): void {
        this.avoided = window.scrollY > 0 ? '' : `, ${this.avoids}`;
        if (!this.isAnimated) {
            this.measure();

            return;
        }
        this.layers.forEach((layer) => layer.fold(false));
        this.measure();
        this.whenPainted(() => {
            this.layers.forEach((layer, depth) => {
                if (depth > 0) {
                    layer.land(
                        PACE.open,
                        DELAY.open + DELAY.openNext * (depth - 1),
                    );
                } else {
                    layer.land(PACE.appear);
                }
            });
            this.draw();
        });
    }

    public goTo(position: number): void {
        const goal = Math.min(Math.max(position, 0), this.steps.length - 1);
        if (goal === this.top) {
            return;
        }
        const old = this.steps[this.top];
        const side = goal > this.top ? -1 : 1;
        this.top = goal;
        if (this.isAnimated) {
            old?.leave(side);
            this.steps[goal]?.arrive(side);
        }
        this.mark();
        this.onStep();
    }

    public async leave(): Promise<void> {
        this.listening.abort();
        this.sizes.disconnect();
        if (this.isAnimated) {
            await this.element.animate(
                { opacity: [1, 0], translate: ['0 0', `0 ${CLOSE.below}px`] },
                CLOSE.timing,
            ).finished;
        }
    }

    public measure(): void {
        const front = this.element.getBoundingClientRect();
        this.fit(
            front.width,
            front.height,
            roomAround(front, `${FIXED_BARS}, ${HEADER_BAR}${this.avoided}`),
        );
        this.draw();
    }

    private draw(): void {
        this.layers.forEach((layer) => layer.draw(this.shape));
    }

    private mark(): void {
        this.steps.forEach(({ element }, index) => {
            element.inert = index !== this.top;
        });
    }

    private listen(): void {
        const { signal } = this.listening;
        this.sizes.observe(this.element);
        window.addEventListener('resize', () => this.measure(), { signal });
        if (this.isAnimated && window.matchMedia(MOUSE_QUERY).matches) {
            window.addEventListener(
                'pointermove',
                (event) => this.tilt(event),
                {
                    passive: true,
                    signal,
                },
            );
            document.documentElement.addEventListener(
                'pointerleave',
                () => {
                    this.cards.style.transform = '';
                },
                { signal },
            );
        }
        onSwipe(
            this.element,
            {
                drag: (_, distance) =>
                    this.steps[this.top]?.hold(followFinger(distance)),
                finds: (target) =>
                    this.current?.contains(target) ? this.current : null,
                release: (_, distance, speed) => this.release(distance, speed),
            },
            signal,
        );
    }

    private release(distance: number, speed: number): void {
        const old = this.top;
        if (isSwiped(distance, speed, this.element.offsetWidth)) {
            this.goTo(old - Math.sign(distance));
        }
        if (this.top === old) {
            this.steps[old]?.settle(this.isAnimated);
        }
    }

    private tilt({ clientX, clientY }: PointerEvent): void {
        const { downwards, reach, strength } = PILE.lean;
        const { height, left, top, width } =
            this.element.getBoundingClientRect();
        const across = (clientX - left - width / 2) / (width / 2 + reach);
        const along = (clientY - top - height / 2) / (height / 2 + reach);
        if (Math.max(Math.abs(across), Math.abs(along)) >= 1) {
            this.cards.style.transform = '';

            return;
        }
        const x = Math.min(
            this.lean.left,
            Math.max(-this.lean.right, across * strength),
        );
        const y = Math.min(
            this.lean.up,
            Math.max(-this.lean.down, along * strength * downwards),
        );
        this.cards.style.transform = `matrix3d(1,0,0,0,0,1,0,0,${x.toFixed(3)},${y.toFixed(3)},1,0,0,0,0,1)`;
    }
}
