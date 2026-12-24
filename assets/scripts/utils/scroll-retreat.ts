const OPENING = 0.4;
const DISTANCE = { away: 48, back: 72 } as const;

export class ScrollRetreat {
    private isAway = false;

    private turn = window.scrollY;

    public read(): boolean {
        const { innerHeight, scrollY } = window;
        const lowest = document.documentElement.scrollHeight - innerHeight;
        const place = Math.min(Math.max(0, scrollY), lowest);
        if (place <= innerHeight * OPENING) {
            this.isAway = false;
            this.turn = place;

            return this.isAway;
        }

        this.turn = this.isAway
            ? Math.max(this.turn, place)
            : Math.min(this.turn, place);
        const distance = this.isAway ? DISTANCE.back : DISTANCE.away;
        if (Math.abs(place - this.turn) > distance) {
            this.isAway = !this.isAway;
            this.turn = place;
        }

        return this.isAway;
    }
}
