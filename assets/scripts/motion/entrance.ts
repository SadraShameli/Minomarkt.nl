import { DrawingHover } from './drawing-hover';
import {
    type EntranceEffect,
    ENTRANCES,
    EntranceStart,
    playEntrance,
} from './effects';
import { enterDrawings } from './play-drawings';
import { Stage } from './stage';

const STYLED_ANIMATION = 'mino-first-';
const HOLD_ANIMATION = 'mino-entrance-hold';

export function isHeld(element: HTMLElement): boolean {
    return stylesheetAnimations(element).some(
        ({ animationName }) => animationName === HOLD_ANIMATION,
    );
}

function stylesheetAnimations(
    element: HTMLElement,
    options?: GetAnimationsOptions,
): CSSAnimation[] {
    return element
        .getAnimations(options)
        .filter((animation) => animation instanceof CSSAnimation);
}

export interface Opening {
    animations: readonly CSSAnimation[];
    drawingsWait: boolean;
}

export function openingOf(element: HTMLElement): Opening | null {
    if (element.dataset.minoFirst === undefined) {
        return null;
    }

    const found = stylesheetAnimations(element, { subtree: true });

    return {
        animations: found.filter(({ animationName }) =>
            animationName.startsWith(STYLED_ANIMATION),
        ),
        drawingsWait: found.some(
            ({ animationName }) => animationName === HOLD_ANIMATION,
        ),
    };
}

function timeUntilStart({ currentTime, effect }: CSSAnimation): number {
    const { delay = 0 } = effect?.getTiming() ?? {};

    return Math.max(
        0,
        delay - (typeof currentTime === 'number' ? currentTime : 0),
    );
}

enum EntranceState {
    Opening = 'opening',
    Shown = 'shown',
    Waiting = 'waiting',
}

export class Entrance {
    private stage: Stage | null = null;

    private readonly drawings: DrawingHover;

    private isEntering = false;

    public constructor(
        public readonly element: HTMLElement,
        private readonly effect: EntranceEffect,
        private readonly onRest: (entrance: Entrance) => void,
    ) {
        this.drawings = new DrawingHover(element);
    }

    public get step(): number {
        return ENTRANCES[this.effect].step;
    }

    public get isImmediate(): boolean {
        return ENTRANCES[this.effect].isImmediate === true;
    }

    public get startsAtEdge(): boolean {
        return ENTRANCES[this.effect].start === EntranceStart.AtEdge;
    }

    public get isWaiting(): boolean {
        return this.element.dataset.minoEntered === EntranceState.Waiting;
    }

    public get isPlaying(): boolean {
        return this.isEntering;
    }

    public wait(): void {
        this.stop();
        this.element.dataset.minoEntered = EntranceState.Waiting;
    }

    public show(): void {
        this.element.dataset.minoEntered = EntranceState.Shown;
    }

    public play(delay: number): void {
        this.stop();
        this.show();
        const stage = new Stage();
        playEntrance(this.element, this.effect, delay, stage);
        this.follow(stage);
    }

    public takeOver({ animations, drawingsWait }: Opening): number {
        const [first] = animations;
        const start = first ? timeUntilStart(first) : 0;
        if (!first && !drawingsWait) {
            this.show();

            return 0;
        }

        const stage = new Stage();
        stage.add(...animations);
        if (drawingsWait) {
            enterDrawings(
                this.element,
                start + ENTRANCES[this.effect].drawingDelay,
                stage,
            );
        }
        this.element.dataset.minoEntered = EntranceState.Opening;
        this.follow(stage);

        return this.isImmediate ? 0 : start + this.step;
    }

    public hover(): void {
        if (!this.isWaiting) {
            this.drawings.start();
        }
    }

    public setInView(isInView: boolean): void {
        this.stage?.setLooping(isInView);
    }

    private follow(stage: Stage): void {
        this.stage = stage;
        this.isEntering = true;
        void stage.settled().then(() => {
            if (this.stage === stage) {
                this.isEntering = false;
                this.show();
                this.onRest(this);
            }
        });
    }

    private stop(): void {
        this.stage?.end();
        this.drawings.end();
        this.stage = null;
        this.isEntering = false;
    }
}
