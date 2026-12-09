export class PrintTime {
    private readonly format: Intl.DateTimeFormat;

    constructor(timeZone: string) {
        this.format = new Intl.DateTimeFormat('nl-NL', {
            timeZone,
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    label(seconds: number): string {
        return this.format.format(new Date(seconds * 1000));
    }
}
