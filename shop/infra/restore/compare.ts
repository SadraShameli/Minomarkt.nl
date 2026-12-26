import { readFile } from 'node:fs/promises';

const Command = {
    Read: 'read',
    Compare: 'compare',
} as const;

const DATABASES = ['medusa', 'payload'] as const;

const TABLES = `
    SELECT format('%I.%I', schemas.nspname, tables.relname) AS name
    FROM pg_class AS tables
    JOIN pg_namespace AS schemas ON schemas.oid = tables.relnamespace
    WHERE tables.relkind = 'r'
        AND tables.relpersistence = 'p'
        AND schemas.nspname NOT IN ('pg_catalog', 'information_schema')
    ORDER BY name
`;

const MEDUSA_FIGURES = {
    'medusa: newest order': `
        SELECT coalesce(extract(epoch FROM max(created_at)) * 1000000, 0)::bigint::text AS value
        FROM "order"
    `,
    'medusa: sum of amount_row': `
        SELECT coalesce(sum(net_cents), 0)::bigint::text AS value
        FROM amount_row
    `,
} as const;

export type Figures = Readonly<Record<string, number>>;

function readField(rows: unknown, field: string): readonly string[] {
    if (!Array.isArray(rows)) {
        throw new Error('The database gave no rows');
    }
    return rows.map((row: unknown) => {
        const value: unknown =
            typeof row === 'object' && row !== null ? Reflect.get(row, field) : undefined;
        if (typeof value !== 'string') {
            throw new Error(`A row has no ${field}`);
        }
        return value;
    });
}

function toFigure(rows: unknown): number {
    const figure = Number(readField(rows, 'value')[0]);
    if (!Number.isSafeInteger(figure)) {
        throw new Error('The database gave no whole number');
    }
    return figure;
}

async function readDatabase(
    database: (typeof DATABASES)[number],
    port: number,
): Promise<Figures> {
    const sql = new Bun.SQL({
        adapter: 'postgres',
        database,
        hostname: '127.0.0.1',
        max: 1,
        port,
        username: 'postgres',
    });
    try {
        return await sql.begin('isolation level repeatable read read only', async (query) => {
            const figures: Record<string, number> = {};
            for (const table of readField(await query.unsafe(TABLES), 'name')) {
                figures[`${database}: rows of ${table}`] = toFigure(
                    await query.unsafe(`SELECT count(*)::text AS value FROM ${table}`),
                );
            }
            if (database === 'medusa') {
                for (const [name, question] of Object.entries(MEDUSA_FIGURES)) {
                    figures[name] = toFigure(await query.unsafe(question));
                }
            }
            return figures;
        });
    } finally {
        await sql.close();
    }
}

async function readFigures(port: number): Promise<Figures> {
    const figures: Record<string, number> = {};
    for (const database of DATABASES) {
        Object.assign(figures, await readDatabase(database, port));
    }
    return figures;
}

function isFigures(value: unknown): value is Figures {
    return (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        Object.values(value).every(Number.isSafeInteger)
    );
}

async function openFigures(path: string | undefined): Promise<Figures> {
    if (path === undefined) {
        throw new Error('Three files are needed: before, after and restored');
    }
    const figures: unknown = JSON.parse(await readFile(path, 'utf8'));
    if (!isFigures(figures) || Object.keys(figures).length === 0) {
        throw new Error('A file holds no figures');
    }
    return figures;
}

export function findDifferences(
    before: Figures,
    after: Figures,
    restored: Figures,
): readonly string[] {
    const names = new Set([before, after, restored].flatMap((figures) => Object.keys(figures)));
    return [...names]
        .filter((name) => {
            const live = [before[name], after[name]].filter((figure) => figure !== undefined);
            const found = restored[name];
            if (found === undefined) {
                return live.length === 2;
            }
            return !(found >= Math.min(...live) && found <= Math.max(...live));
        })
        .sort();
}

if (import.meta.main) {
    const [command, ...words] = process.argv.slice(2);
    switch (command) {
        case Command.Read:
            console.log(JSON.stringify(await readFigures(Number(words[0]))));
            break;
        case Command.Compare: {
            const [before, after, restored] = words;
            const differences = findDifferences(
                await openFigures(before),
                await openFigures(after),
                await openFigures(restored),
            );
            if (differences.length > 0) {
                console.log(differences.join('\n'));
            }
            break;
        }
        default:
            throw new Error('Use: compare.ts read <port> or compare.ts compare <three files>');
    }
}
