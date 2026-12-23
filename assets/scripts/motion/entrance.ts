import { DrawingHover } from './drawing-hover';
import {
    type EntranceEffect,
    ENTRANCES,
    EntranceStart,
    playEntrance,
} from './effects';
import { Stage } from './stage';

enum EntranceState {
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
        this.stage = stage;
        this.isEntering = true;
        playEntrance(this.element, this.effect, delay, stage);
        void stage.settled().then(() => {
            if (this.stage === stage) {
                this.isEntering = false;
                this.onRest(this);
            }
        });
    }

    public hover(): void {
        if (!this.isWaiting) {
            this.drawings.start();
        }
    }

    public setInView(isInView: boolean): void {
        this.stage?.setLooping(isInView);
    }

    private stop(): void {
        this.stage?.end();
        this.drawings.end();
        this.stage = null;
        this.isEntering = false;
    }
}
