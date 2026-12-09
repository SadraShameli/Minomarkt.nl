export class PrintClock {
    private static current = Date.now();
    private static readonly INTERVAL_MS = 10000;

    static snapshot = (): number => PrintClock.current;

    static subscribe = (listener: () => void): (() => void) => {
        const timer = setInterval(() => {
            PrintClock.current = Date.now();
            listener();
        }, PrintClock.INTERVAL_MS);
        return () => clearInterval(timer);
    };
}
