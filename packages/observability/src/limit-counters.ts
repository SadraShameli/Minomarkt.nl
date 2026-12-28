import { type LimitName, LIMITS } from '@minomarkt/shared/limits';
import { RateLimiterRedis } from 'rate-limiter-flexible';

import { forNobody } from './caller.ts';
import { connectRedis } from './redis.ts';

interface CounterPlace {
    readonly address: string;
    readonly prefix: string;
}

export class LimitCounters {
    readonly #readPlace: () => CounterPlace;
    #connection: ReturnType<typeof connectRedis> | undefined;
    #fault: unknown;

    constructor(readPlace: () => CounterPlace) {
        this.#readPlace = readPlace;
    }

    get fault(): unknown {
        return this.#fault;
    }

    async counterOf(name: LimitName): Promise<RateLimiterRedis> {
        const { address, prefix } = this.#readPlace();
        this.#connection ??= forNobody(() =>
            connectRedis(address, (fault) => {
                this.#fault = fault;
            }),
        );
        return new RateLimiterRedis({
            duration: LIMITS[name].seconds,
            keyPrefix: `${prefix}:${name}`,
            points: LIMITS[name].number,
            rejectIfRedisNotReady: true,
            storeClient: await this.#connection,
            useRedisPackage: true,
        });
    }

    async giveBack(name: LimitName, key: string): Promise<void> {
        const counter = await this.counterOf(name);
        const count = await counter.get(key);
        if (count !== null && count.consumedPoints > 0) {
            await counter.reward(key);
        }
    }
}

export function secondsToWait(milliseconds: number): number {
    return Math.max(1, Math.ceil(milliseconds / 1000));
}
