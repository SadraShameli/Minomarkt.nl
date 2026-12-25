const OPENING = 0.4;
const READING_ON = 48;
const TOP = 1;
const COMING_BACK = 1;
const ROOM_AHEAD = 0.5;

export interface BarPlace {
    readonly isFree: boolean;
    readonly roomAbove: number;
}

export class ScrollRetreat {
    private isAway: boolean;

    private turn: number;

    public constructor(private readonly held: HTMLElement | null = null) {
        this.turn = this.place;
        this.isAway = this.turn > this.end;
    }

    public get end(): number {
        return window.innerHeight * OPENING + this.start;
    }

    public read(bar: BarPlace): boolean {
        const { place } = this;
        const mayTurn = this.isAway
            ? this.isBack(place, bar)
            : this.isLeaving(place, bar);
        if (mayTurn) {
            this.isAway = !this.isAway;
            this.turn = place;
        }

        return this.isAway;
    }

    private get start(): number {
        return this.held?.offsetHeight ?? 0;
    }

    private get place(): number {
        const { innerHeight, scrollY } = window;
        const lowest = document.documentElement.scrollHeight - innerHeight;

        return Math.min(Math.max(0, scrollY), lowest);
    }

    private isBack(place: number, { isFree, roomAbove }: BarPlace): boolean {
        const { innerHeight } = window;
        this.turn = Math.max(this.turn, place);
        const isUp =
            this.turn - place >= innerHeight * COMING_BACK &&
            roomAbove >= innerHeight * ROOM_AHEAD;

        return isFree && roomAbove > 0 && (this.isAtStart(place) || isUp);
    }

    private isLeaving(place: number, { isFree, roomAbove }: BarPlace): boolean {
        this.turn = Math.min(this.turn, place);
        const readOn = place - this.turn;
        const isOpening = place <= this.end;
        const isInTheWay =
            !isFree && (this.isAtStart(place) || (isOpening && readOn > 0));

        return (
            roomAbove <= 0 || isInTheWay || (!isOpening && readOn > READING_ON)
        );
    }

    private isAtStart(place: number): boolean {
        return place <= this.start + TOP;
    }
}
