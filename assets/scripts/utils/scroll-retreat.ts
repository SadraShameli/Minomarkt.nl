const OPENING = 0.4;
const READING_ON = 48;
const TOP = 1;
const COMING_BACK = 1;
const ROOM_AHEAD = 0.5;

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

    public read(roomAbove: number): boolean {
        const { place } = this;
        const mayTurn = this.isAway
            ? this.isBack(place, roomAbove)
            : this.isLeaving(place, roomAbove);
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

    private isBack(place: number, roomAbove: number): boolean {
        const { innerHeight } = window;
        this.turn = Math.max(this.turn, place);

        return place <= this.start + TOP
            ? roomAbove > 0
            : this.turn - place >= innerHeight * COMING_BACK &&
                  roomAbove >= innerHeight * ROOM_AHEAD;
    }

    private isLeaving(place: number, roomAbove: number): boolean {
        this.turn = Math.min(this.turn, place);

        return (
            roomAbove <= 0 ||
            (place > this.end && place - this.turn > READING_ON)
        );
    }
}
