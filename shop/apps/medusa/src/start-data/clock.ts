const RealDate = Date;

export async function atMoment<Result>(
    moment: Date,
    work: () => Promise<Result>,
): Promise<Result> {
    const shift = moment.getTime() - RealDate.now();
    const now = (): number => RealDate.now() + shift;
    globalThis.Date = new Proxy(RealDate, {
        construct: (target, values, made) =>
            Reflect.construct(
                target,
                values.length === 0 ? [now()] : values,
                made,
            ),
        get: (target, name) =>
            name === 'now' ? now : Reflect.get(target, name, target),
    });
    try {
        return await work();
    } finally {
        globalThis.Date = RealDate;
    }
}
