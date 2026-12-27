interface Row {
    count: number;
    ends: number;
}

export const rows = new Map<string, Row>();

function readRow(key: string): Row | undefined {
    const row = rows.get(key);
    return row && row.ends > Date.now() ? row : undefined;
}

export const redis = {
    isReady: true,
    eval: (
        _script: string,
        options: { arguments: string[]; keys: string[] },
    ) => {
        const [key = ''] = options.keys;
        const [points, seconds] = options.arguments.map(Number);
        const row = readRow(key) ?? {
            count: 0,
            ends: Date.now() + (seconds ?? 0) * 1000,
        };
        row.count += points ?? 0;
        rows.set(key, row);
        return Promise.resolve([row.count, row.ends - Date.now()]);
    },
    multi: () => {
        const answers: (null | number | string)[] = [];
        const chain = {
            exec: () => Promise.resolve(answers),
            get: (key: string) => {
                answers.push(readRow(key)?.count.toString() ?? null);
                return chain;
            },
            pTTL: (key: string) => {
                answers.push((readRow(key)?.ends ?? 0) - Date.now());
                return chain;
            },
        };
        return chain;
    },
};

export function connectRedis(): Promise<typeof redis> {
    return Promise.resolve(redis);
}
