const RealDate = Date;

interface Reflecting {
    readonly construct: (
        target: DateConstructor,
        values: readonly unknown[],
        made: Parameters<typeof Reflect.construct>[2],
    ) => object;
    readonly get: (target: DateConstructor, name: string | symbol) => unknown;
}

const reflecting: Reflecting = Reflect;

export async function atMoment<Result>(
    moment: Date,
    work: () => Promise<Result>,
): Promise<Result> {
    const shift = moment.getTime() - RealDate.now();
    const now = (): number => RealDate.now() + shift;
    globalThis.Date = new Proxy(RealDate, {
        construct: (target, values, made) =>
            reflecting.construct(
                target,
                values.length === 0 ? [now()] : values,
                made,
            ),
        get: (target, name) =>
            name === 'now' ? now : reflecting.get(target, name),
    });
    try {
        return await work();
    } finally {
        globalThis.Date = RealDate;
    }
}
