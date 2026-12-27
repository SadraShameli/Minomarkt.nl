import { sql } from '@payloadcms/db-postgres';
import { type Payload, readMigrationFiles } from 'payload';

const MADE_BY_PUSH = -1;

async function hasMigrationTable({ db }: Payload): Promise<boolean> {
    const { rows } = await db.drizzle.execute(
        sql`select to_regclass('payload_migrations') is not null as "exists"`,
    );
    return rows[0]?.exists === true;
}

async function readMigrationsThatRan(
    payload: Payload,
): Promise<ReadonlyMap<string, number>> {
    if (!(await hasMigrationTable(payload))) {
        return new Map();
    }
    const { docs } = await payload.find({
        collection: 'payload-migrations',
        pagination: false,
    });
    return new Map(docs.map(({ batch, name }) => [name ?? '', batch ?? 0]));
}

export async function upgradeTables(
    payload: Payload,
): Promise<readonly string[]> {
    const before = await readMigrationsThatRan(payload);
    if ([...before.values()].includes(MADE_BY_PUSH)) {
        throw new Error(
            'De tabellen van Payload zijn nog op de oude manier gemaakt (push). Er is niets veranderd. Begin met een lege database.',
        );
    }
    await payload.db.migrate();
    const after = await readMigrationsThatRan(payload);
    const wanted = await readMigrationFiles({ payload });
    const missing = wanted.filter(({ name }) => !after.has(name));
    if (wanted.length === 0 || missing.length > 0) {
        throw new Error(
            `Niet alle tabellen van Payload zijn gemaakt: ${missing.map(({ name }) => name).join(', ') || 'er zijn geen migraties gevonden'}`,
        );
    }
    return [
        `${after.size - before.size} van ${wanted.length} migraties uitgevoerd`,
    ];
}
