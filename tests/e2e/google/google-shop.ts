import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import {
    LEFT_OUT,
    PRETEND_CODE,
    PRETEND_MENU,
    PRETEND_PRODUCTS,
    PRETEND_REFUSALS,
} from '@minomarkt/infra/local/outside/google-names';
import type { GooglePermission } from '@minomarkt/shared/settings/google';
import type { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { Role } from '@minomarkt/shared/values/people';
import {
    OutsideCopyService,
    SettingGroup,
} from '@minomarkt/shared/values/staff-actions';
import type { Page } from '@playwright/test';
import { z } from 'zod';

import { dashboard, inDatabase } from '../access/own-staff.ts';
import { readSetting } from '../fixtures/settings.ts';
import { expect, test as base } from '../fixtures/shop.ts';
import { dishOf } from '../menu/shop-data.ts';
import {
    saveGroup,
    sendConfirmed,
    type SignedIn,
    signInAs,
} from '../settings/settings-page.ts';

export const CLIENT_ID = 'verzonnen-client.example.test';
export const CLIENT_SECRET = 'verzonnen-geheim-van-google';
export const GOOGLE_PAGE = '/app/settings/winkel/google';
export const CONNECT = '/admin/shop/google/connect';
export const ARRIVES_WITHIN_MS = 300_000;

const IN_CONTAINER = 'host.docker.internal';
const JOB = 'google-menu';
const JOB_TIME = 120_000;
const RESULT = '{"menu":';
const MENU = '/admin/shop/google/menu';
const DISHES = '/admin/shop/dishes';
const PENDING = 'google-connection:*';
const SHOP_FOLDER = fileURLToPath(new URL('../../../', import.meta.url));

const execute = promisify(execFile);

export type DishKey = Parameters<typeof dishOf>[0];

const Start = z.object({ address: z.url() });

const Label = z.tuple([
    z.object({ description: z.string(), displayName: z.string() }),
]);

const Option = z.object({
    attributes: z.object({
        dietaryRestriction: z.array(z.string()),
        price: z.object({ nanos: z.int(), units: z.string() }),
        spiciness: z.string().optional(),
    }),
    labels: Label,
});

const Item = Option.extend({ options: z.array(Option).default([]) });

const SentMenu = z.object({
    sections: z.array(z.object({ items: z.array(Item), labels: Label })),
    sourceUrl: z.string(),
});

export type SentMenu = z.infer<typeof SentMenu>;
export type SentItem = z.infer<typeof Item>;

const Product = z.object({
    offerId: z.string(),
    productAttributes: z.object({
        availability: z.string(),
        description: z.string(),
        imageLink: z.string().optional(),
        link: z.string(),
        price: z.object({ amountMicros: z.string() }),
        productTypes: z.array(z.string()),
        salePrice: z.object({ amountMicros: z.string() }).optional(),
        title: z.string(),
    }),
});

export type SentProduct = z.infer<typeof Product>;

const Result = z.object({
    menu: z.object({
        failure: z.object({ fault: z.string() }).optional(),
        state: z.string(),
    }),
    products: z.object({
        state: z.string(),
        verdict: z
            .object({
                refused: z.int(),
                shown: z.array(
                    z.object({ name: z.string(), reason: z.string() }),
                ),
            })
            .nullish(),
    }),
});

export type JobResult = z.infer<typeof Result>;

const Preview = z.object({ menu: SentMenu.nullable(), text: z.string() });

const Dishes = z.object({
    dishes: z.array(z.object({ address: z.string(), id: z.string() })),
});

const Fields = z.record(z.string(), z.unknown());

const StoredDish = z.object({
    dish: z.looseObject({
        category_ids: z.array(z.string()),
        details: Fields,
    }),
    stock: z.object({ number: z.int().nullable() }),
    version: z.string().nullable(),
});

type StoredDish = z.infer<typeof StoredDish>;

interface DishChange {
    readonly [field: string]: unknown;
    readonly details?: z.infer<typeof Fields> | undefined;
}

async function withLocalRedis<Result>(
    work: (redis: Bun.RedisClient) => Promise<Result>,
): Promise<Result> {
    const redis = new Bun.RedisClient(
        `redis://127.0.0.1:${readSetting('REDIS_PORT')}`,
    );
    try {
        return await work(redis);
    } finally {
        redis.close();
    }
}

function onThisComputer(address: string): string {
    return address.replace(IN_CONTAINER, 'localhost');
}

export async function startConnecting(page: Page): Promise<string> {
    const answer = await page.request.post(dashboard(CONNECT));
    expect(answer.ok(), `connect: ${answer.status()}`).toBe(true);
    return onThisComputer(Start.parse(await answer.json()).address);
}

export function letTenMinutesPass(): Promise<void> {
    return withLocalRedis(async (redis) => {
        const keys = await redis.keys(PENDING);
        expect(keys.length).toBeGreaterThan(0);
        for (const key of keys) {
            const seconds = await redis.ttl(key);
            expect(seconds).toBeGreaterThan(0);
            expect(seconds).toBeLessThanOrEqual(600);
            await redis.del(key);
        }
    });
}

async function forgetSent(): Promise<void> {
    await withLocalRedis((redis) =>
        redis.del(PRETEND_MENU, PRETEND_PRODUCTS, PRETEND_REFUSALS),
    );
    await inDatabase(async (sql) => {
        await sql`delete from "outside_copy" where "service" in (${OutsideCopyService.BusinessProfile}, ${OutsideCopyService.Merchant})`;
        await sql`delete from "message" where "key" like 'alert:google_failed:%' or "key" like 'alert:keys_unreadable:google:%'`;
    });
}

async function putSettingsAside(): Promise<void> {
    await inDatabase(
        (sql) =>
            sql`update "setting" set "deleted_at" = now() where "group" = ${SettingGroup.Google} and "deleted_at" is null`,
    );
}

async function putSettingsBack(): Promise<void> {
    await inDatabase((sql) =>
        sql.begin(async (work) => {
            await work`delete from "setting" where "group" = ${SettingGroup.Google} and "deleted_at" is null`;
            await work`update "setting" set "deleted_at" = null where "id" = (select "id" from "setting" where "group" = ${SettingGroup.Google} order by "deleted_at" desc limit 1)`;
        }),
    );
}

function valuesBefore(before: DishChange, change: DishChange): DishChange {
    const { details, ...fields } = change;
    const pick = (source: object, names: readonly string[]) =>
        Object.fromEntries(
            Object.entries(source).filter(([name]) => names.includes(name)),
        );
    return {
        ...pick(before, Object.keys(fields)),
        ...(details && {
            details: pick(before.details ?? {}, Object.keys(details)),
        }),
    };
}

export class GoogleShop {
    private readonly undo: (() => Promise<void>)[] = [];

    public constructor(public readonly owner: SignedIn) {}

    public get page(): Page {
        return this.owner.page;
    }

    public async fillIn(): Promise<void> {
        await saveGroup(
            this.page,
            SettingGroup.Google,
            {
                accountId: '1001',
                clientId: CLIENT_ID,
                locationId: '2002',
                merchantAccountId: '3003',
            },
            { clientSecret: CLIENT_SECRET },
        );
    }

    public async connect(
        leftOut: readonly GooglePermission[] = [],
    ): Promise<void> {
        const address = new URL(await startConnecting(this.page));
        address.searchParams.set(
            'code',
            [PRETEND_CODE, ...leftOut].join(LEFT_OUT),
        );
        await this.page.goto(address.href);
        await expect(this.page).toHaveURL(/verbinding=connected/);
    }

    public async runJob(): Promise<JobResult> {
        await inDatabase(
            (sql) => sql`delete from "job_run" where "job" = ${JOB}`,
        );
        const { stdout } = await execute(
            process.execPath,
            [
                'run',
                'cli',
                'jobs',
                'run',
                '--name',
                JOB,
                '--person',
                this.owner.person.email,
                '--confirm',
            ],
            { cwd: SHOP_FOLDER, timeout: JOB_TIME },
        );
        const line = stdout.split('\n').find((one) => one.startsWith(RESULT));
        if (line === undefined) {
            throw new Error(`The job ${JOB} gave no result.`);
        }
        return Result.parse(JSON.parse(line));
    }

    public async preview(): Promise<z.infer<typeof Preview>> {
        const answer = await this.page.request.get(dashboard(MENU));
        expect(answer.ok(), `preview: ${answer.status()}`).toBe(true);
        return Preview.parse(await answer.json());
    }

    public keptMenus(): Promise<string | null> {
        return withLocalRedis((redis) => redis.get(PRETEND_MENU));
    }

    public async keepMenus(menus: readonly object[]): Promise<string> {
        const text = JSON.stringify(menus);
        await withLocalRedis((redis) => redis.set(PRETEND_MENU, text));
        return text;
    }

    public async sentMenu(): Promise<SentMenu> {
        const kept = await this.keptMenus();
        const [menu] = z
            .array(SentMenu)
            .length(1)
            .parse(JSON.parse(kept ?? '[]'));
        if (menu === undefined) {
            throw new Error('Google has no menu.');
        }
        return menu;
    }

    public async products(): Promise<SentProduct[]> {
        const kept = await withLocalRedis((redis) =>
            redis.hvals(PRETEND_PRODUCTS),
        );
        return kept.map((text) => Product.parse(JSON.parse(text)));
    }

    public async productOf(key: DishKey): Promise<SentProduct | null> {
        const ending = `/product/${dishOf(key).address}/`;
        const found = (await this.products()).filter(
            ({ productAttributes: { link } }) => link.endsWith(ending),
        );
        expect(found.length, `${key} stands there once`).toBeLessThan(2);
        return found[0] ?? null;
    }

    public async forgetProduct({ offerId }: SentProduct): Promise<void> {
        await withLocalRedis((redis) => redis.hdel(PRETEND_PRODUCTS, offerId));
    }

    public async refuse(
        { offerId }: SentProduct,
        reason: string,
    ): Promise<void> {
        await withLocalRedis((redis) =>
            redis.hset(PRETEND_REFUSALS, { [offerId]: reason }),
        );
    }

    public countAlerts(kind: AlertKind): Promise<number> {
        return inDatabase(async (sql) => {
            const rows = await sql<
                unknown[]
            >`select "id" from "message" where "kind" = ${kind} and "key" like ${`alert:${kind}:%`} and "place" = 'dashboard'`;
            return rows.length;
        });
    }

    public async idOf(key: DishKey): Promise<string> {
        const answer = await this.page.request.get(dashboard(DISHES));
        const { address } = dishOf(key);
        const dish = Dishes.parse(await answer.json()).dishes.find(
            (one) => one.address === address,
        );
        if (dish === undefined) {
            throw new Error(`The shop has no ${key}.`);
        }
        return dish.id;
    }

    public async changeDish(key: DishKey, change: DishChange): Promise<void> {
        const id = await this.idOf(key);
        const before = await this.saveDish(id, change);
        this.undo.push(async () => {
            await this.saveDish(id, valuesBefore(before, change));
        });
    }

    public undoLater(work: () => Promise<void>): void {
        this.undo.push(work);
    }

    public async putBack(): Promise<void> {
        for (
            let work = this.undo.pop();
            work !== undefined;
            work = this.undo.pop()
        ) {
            await work();
        }
    }

    public async readDish(id: string): Promise<StoredDish> {
        const answer = await this.page.request.get(
            dashboard(`${DISHES}/${id}`),
        );
        return StoredDish.parse(await answer.json());
    }

    private async saveDish(
        id: string,
        change: DishChange,
    ): Promise<DishChange> {
        const { dish, version } = await this.readDish(id);
        await sendConfirmed(this.page, `${DISHES}/${id}`, {
            change,
            version,
        });
        return dish;
    }
}

export const test = base.extend<{ google: GoogleShop }>({
    google: async ({ newVisitor, request }, use) => {
        const owner = await signInAs(Role.Owner, { newVisitor, request });
        const google = new GoogleShop(owner);
        await owner.page.route(
            ({ hostname }) => hostname === IN_CONTAINER,
            (route) =>
                route.fulfill({
                    headers: {
                        location: onThisComputer(route.request().url()),
                    },
                    status: 302,
                }),
        );
        await putSettingsAside();
        await forgetSent();
        try {
            await use(google);
        } finally {
            try {
                await google.putBack();
            } finally {
                await putSettingsBack();
                await forgetSent();
            }
        }
    },
});

export { expect } from '../fixtures/shop.ts';
