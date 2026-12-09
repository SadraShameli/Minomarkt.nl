export class PrintAge {
    private static readonly SECONDS_PER_MINUTE = 60;
    private static readonly MINUTES_PER_HOUR = 60;
    private static readonly HOURS_PER_DAY = 24;

    static format(now: number, orderedAt: number): string {
        const minutes = Math.max(
            0,
            Math.floor((now - orderedAt) / PrintAge.SECONDS_PER_MINUTE),
        );
        const hours = Math.floor(minutes / PrintAge.MINUTES_PER_HOUR);
        const days = Math.floor(hours / PrintAge.HOURS_PER_DAY);
        const unit = days > 0 ? 'day' : hours > 0 ? 'hour' : 'minute';
        const value = days > 0 ? days : hours > 0 ? hours : minutes;
        return new Intl.NumberFormat('nl-NL', {
            style: 'unit',
            unit,
            unitDisplay: 'short',
        }).format(value);
    }
}
