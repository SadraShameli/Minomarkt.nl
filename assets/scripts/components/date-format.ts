export class DateFormat {
    private readonly order: readonly string[];

    private readonly separator: string;

    public constructor(private readonly pattern: string) {
        this.order = pattern.split(/[^dmy]/);
        this.separator = pattern.replace(/[dmy]/g, '').charAt(0);
    }

    public format(date: Date): string {
        return this.pattern
            .replace('d', String(date.getDate()).padStart(2, '0'))
            .replace('m', String(date.getMonth() + 1).padStart(2, '0'))
            .replace('y', String(date.getFullYear()));
    }

    public parse(value: string): Date | null {
        const parts = value.trim().split(this.separator).map(Number);
        const [day, month, year] = ['d', 'm', 'y'].map(
            (part) => parts[this.order.indexOf(part)] ?? NaN,
        );
        if (!day || !month || !year) {
            return null;
        }

        const date = new Date(year, month - 1, day);

        return date.getMonth() === month - 1 && date.getDate() === day
            ? date
            : null;
    }
}
