import { z } from 'zod';

import { LOCALHOST } from '../integration/places.ts';

type BeforeWrite = (name: string) => void;

type Query = (this: object, ...given: unknown[]) => unknown;

interface Connection {
    isInTransaction: boolean;
    written: string | null;
}

const WRITE =
    /^\s*(?:with\b.*?(?<!\bfor\s+))?\b(insert\s+into|update|delete\s+from)\s+([\w".]+)/is;
const BEGIN = /^\s*begin\b/i;
const COMMIT = /^\s*commit\b/i;
const ROLLBACK = /^\s*rollback\b(?!\s+to\b)/i;
const NOT_OF_THE_SHOP = 'workflow_execution';

const OF_ONE_CONNECTION = [
    'connection',
    'content-encoding',
    'content-length',
    'host',
    'transfer-encoding',
] as const;

const Statement = z.union([
    z.string(),
    z.object({ text: z.string() }).transform(({ text }) => text),
]);

const DatabaseClient = z.object({
    driver: z.object({
        Client: z.custom<{ readonly prototype: { query: Query } }>(
            (value) => typeof value === 'function',
        ),
    }),
});

function nameOfWrite(statement: string): string | null {
    const [, action, table] = WRITE.exec(statement) ?? [];
    return action === undefined ||
        table === undefined ||
        table.includes(NOT_OF_THE_SHOP)
        ? null
        : `${action.toLowerCase()} ${table}`;
}

export function watchDatabase(
    databaseClient: unknown,
    beforeWrite: BeforeWrite,
): void {
    const { prototype } = DatabaseClient.parse(databaseClient).driver.Client;
    const real = prototype.query;
    const connections = new WeakMap<object, Connection>();
    prototype.query = function query(this: object, ...given) {
        const known = connections.get(this) ?? {
            isInTransaction: false,
            written: null,
        };
        connections.set(this, known);
        const statement = Statement.safeParse(given[0]).data ?? '';
        const name = nameOfWrite(statement);
        if (BEGIN.test(statement)) {
            known.isInTransaction = true;
            known.written = null;
        } else if (COMMIT.test(statement) || ROLLBACK.test(statement)) {
            if (known.written !== null && COMMIT.test(statement)) {
                beforeWrite(`commit of ${known.written}`);
            }
            known.isInTransaction = false;
            known.written = null;
        } else if (name !== null && known.isInTransaction) {
            known.written ??= name;
        } else if (name !== null) {
            beforeWrite(name);
        }
        return Reflect.apply(real, this, given);
    };
}

function passedOn(given: Headers): Headers {
    const headers = new Headers(given);
    for (const name of OF_ONE_CONNECTION) {
        headers.delete(name);
    }
    return headers;
}

export function openDoorToMollie(
    mollieAddress: string,
    beforeWrite: BeforeWrite,
): string {
    const door = Bun.serve({
        fetch: async (request) => {
            const { method } = request;
            const { pathname, search } = new URL(request.url);
            const isReading = method === 'GET';
            if (!isReading) {
                beforeWrite(`${method} ${pathname} at Mollie`);
            }
            const answer = await fetch(
                new URL(`${pathname}${search}`, mollieAddress),
                {
                    headers: passedOn(request.headers),
                    method,
                    ...(!isReading && { body: await request.arrayBuffer() }),
                },
            );
            return new Response(await answer.arrayBuffer(), {
                headers: passedOn(answer.headers),
                status: answer.status,
            });
        },
        hostname: LOCALHOST,
        port: 0,
    });
    return new URL(new URL(mollieAddress).pathname, door.url).href;
}
