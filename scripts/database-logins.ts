import { SQL } from 'bun';

export const Login = {
    Medusa: 'medusa',
    Site: 'site',
} as const;

export type Login = (typeof Login)[keyof typeof Login];

export interface OwnedDatabase {
    readonly address: string;
    readonly password: string;
}

const LIMITS =
    'login nosuperuser nocreatedb nocreaterole noreplication nobypassrls';

async function writeLogin(
    owner: SQL,
    login: Login,
    password: string,
): Promise<void> {
    const [known]: unknown[] = await owner`
        select rolname from pg_roles where rolname = ${login}
    `;
    const action = known === undefined ? 'create' : 'alter';
    const [statement]: { text: string }[] = await owner`
        select format(
            ${`${action} role %I with ${LIMITS} password %L`}::text,
            ${login}::text,
            ${password}::text
        ) as text
    `;
    if (statement === undefined) {
        throw new Error(`The login ${login} could not be written.`);
    }
    await owner.unsafe(statement.text);
}

async function closeToOthers(owner: SQL, login: Login): Promise<void> {
    const [database]: { name: string }[] = await owner`
        select current_database() as name
    `;
    if (database === undefined) {
        throw new Error('The database has no name.');
    }
    await owner`revoke all on database postgres, template1 from public`;
    await owner`revoke all on database ${owner(database.name)} from public`;
    await owner`
        grant connect on database ${owner(database.name)} to ${owner(login)}
    `;
}

async function giveRows(owner: SQL, login: Login): Promise<void> {
    await owner`grant usage on schema public to ${owner(login)}`;
    await owner`
        grant select, insert, update, delete
        on all tables in schema public to ${owner(login)}
    `;
    await owner`
        grant usage, select on all sequences in schema public
        to ${owner(login)}
    `;
}

async function giveSearchTables(owner: SQL): Promise<void> {
    await owner`grant create on schema public to ${owner(Login.Medusa)}`;
    const tables: { name: string }[] = await owner`
        select tablename as name from pg_tables
        where schemaname = 'public' and tableowner <> ${Login.Medusa}
            and tablename in (select table_name from search_postgres_index)
    `;
    for (const { name } of tables) {
        await owner`
            alter table ${owner(name)} owner to ${owner(Login.Medusa)}
        `;
    }
}

export async function openForSite({
    address,
    password,
}: OwnedDatabase): Promise<void> {
    await using sql = new SQL(address, { max: 1 });
    await sql.begin(async (owner) => {
        await writeLogin(owner, Login.Site, password);
        await closeToOthers(owner, Login.Site);
        await giveRows(owner, Login.Site);
    });
}

export async function openForMedusa({
    address,
    password,
}: OwnedDatabase): Promise<void> {
    await using sql = new SQL(address, { max: 1 });
    await sql.begin(async (owner) => {
        await writeLogin(owner, Login.Medusa, password);
        await closeToOthers(owner, Login.Medusa);
        await giveRows(owner, Login.Medusa);
        await owner`
            grant update on all sequences in schema public
            to ${owner(Login.Medusa)}
        `;
        await giveSearchTables(owner);
    });
}

function readSetting(name: string): string {
    const value = process.env[name];
    if (value === undefined || value === '') {
        throw new Error(`${name} is missing.`);
    }
    return value;
}

if (import.meta.main) {
    await openForSite({
        address: readSetting('PAYLOAD_DATABASE_URL'),
        password: readSetting('SITE_DATABASE_PASSWORD'),
    });
    await openForMedusa({
        address: readSetting('MEDUSA_DATABASE_URL'),
        password: readSetting('MEDUSA_DATABASE_PASSWORD'),
    });
}
