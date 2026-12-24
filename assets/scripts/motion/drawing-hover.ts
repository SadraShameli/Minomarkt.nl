import { hoverDrawings, unfinishedMotions } from './play-drawings';
import { Stage } from './stage';

export class DrawingHover {
    private stage: Stage | null = null;

    private isExpected = false;

    public constructor(private readonly area: HTMLElement) {}

    public start(): void {
        if (this.stage || this.isExpected) {
            return;
        }

        const unfinished = unfinishedMotions(this.area);
        if (unfinished.length > 0) {
            void this.startAfter(unfinished);

            return;
        }

        const stage = new Stage();
        this.stage = stage;
        hoverDrawings(this.area, stage);
        void stage.settled().then(() => {
            if (this.stage === stage) {
                this.stage = null;
            }
        });
    }

    public end(): void {
        this.stage?.end();
        this.stage = null;
    }

    private async startAfter(motions: readonly Animation[]): Promise<void> {
        this.isExpected = true;
        await Promise.allSettled(motions.map(({ finished }) => finished));
        this.isExpected = false;
        if (this.area.matches(':hover')) {
            this.start();
        }
    }
}
