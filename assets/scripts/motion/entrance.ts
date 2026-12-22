import { playDrawings } from './details';
import { ENTRANCES, EntranceEffect, playEntrance } from './effects';
import { Stage } from './stage';

enum EntranceState {
    Shown = 'shown',
    Waiting = 'waiting',
}

const HOVER_EFFECTS: ReadonlySet<EntranceEffect> = new Set([
    EntranceEffect.Card,
    EntranceEffect.Row,
]);

export class Entrance {
    private stage: Stage | null = null;

    private hoverStage: Stage | null = null;

    private isEntering = false;

    public constructor(
        public readonly element: HTMLElement,
        private readonly effect: EntranceEffect,
        private readonly onRest: (entrance: Entrance) => void,
    ) {}

    public get step(): number {
        return ENTRANCES[this.effect].step;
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

    public replayDrawings(): void {
        if (
            !HOVER_EFFECTS.has(this.effect) ||
            this.isWaiting ||
            this.isEntering ||
            this.hoverStage ||
            this.element.querySelector('[data-mino-drawing-loop]')
        ) {
            return;
        }

        const stage = new Stage();
        this.hoverStage = stage;
        playDrawings(this.element, 0, stage);
        void stage.settled().then(() => {
            if (this.hoverStage === stage) {
                this.hoverStage = null;
            }
        });
    }

    public setInView(isInView: boolean): void {
        this.stage?.setLooping(isInView);
    }

    private stop(): void {
        this.stage?.end();
        this.hoverStage?.end();
        this.stage = null;
        this.hoverStage = null;
        this.isEntering = false;
    }
}
