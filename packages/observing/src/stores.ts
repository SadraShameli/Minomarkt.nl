import { withRedis } from './redis.ts';

const CONNECT_SECONDS = 5;

interface StoreAddresses {
    readonly database: string;
    readonly redis: string;
}

interface StoreAnswers {
    readonly database: boolean;
    readonly redis: boolean;
}

export async function askStores(
    addresses: StoreAddresses,
): Promise<StoreAnswers> {
    const [database, redis] = await Promise.all([
        answers(askDatabase(addresses.database)),
        answers(withRedis(addresses.redis, (client) => client.ping())),
    ]);
    return { database, redis };
}

async function askDatabase(address: string): Promise<void> {
    await using database = new Bun.SQL(address, {
        connectionTimeout: CONNECT_SECONDS,
        max: 1,
    });
    await database`SELECT 1`;
}

function answers(question: Promise<unknown>): Promise<boolean> {
    return question.then(
        () => true,
        () => false,
    );
}
