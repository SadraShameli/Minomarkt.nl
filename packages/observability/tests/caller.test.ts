import { LimitName } from '@minomarkt/shared/limits';
import { init } from '@sentry/bun';
import {
    getCurrentScope,
    getIsolationScope,
    withIsolationScope,
} from '@sentry/core';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { forgetHeaders, forNobody, nameCaller } from '../src/caller.ts';
import { LimitCounters } from '../src/limit-counters.ts';

const { connectRedis } = vi.hoisted(() => ({ connectRedis: vi.fn() }));

vi.mock('../src/redis.ts', () => ({ connectRedis }));

beforeAll(() => {
    init({
        defaultIntegrations: false,
        dsn: 'https://invented@errors.example.test/1',
    });
});

afterAll(() => {
    getCurrentScope().setClient(undefined);
});

function inRequest<Result>(work: () => Result): Result {
    return withIsolationScope((scope) => {
        scope.setSDKProcessingMetadata({
            normalizedRequest: {
                headers: { 'x-visitor-ip': '198.51.100.9' },
                method: 'GET',
            },
        });
        return work();
    });
}

const known = () => getIsolationScope().getScopeData();

it('names who asks for the length of one request', () => {
    inRequest(() => {
        nameCaller('cus_1');
        expect(known().user).toEqual({ id: 'cus_1' });
    });
    inRequest(() => {
        expect(known().user).not.toHaveProperty('id', 'cus_1');
    });
});

it('names nobody outside of a request', () => {
    nameCaller('cus_1');
    expect(known().user).not.toHaveProperty('id', 'cus_1');
});

it('forgets the headers of who is not the site, and nothing else', () => {
    inRequest(() => {
        forgetHeaders();
        expect(known().sdkProcessingMetadata.normalizedRequest).toEqual({
            headers: {},
            method: 'GET',
        });
    });
});

it('leaves who asked behind for work that goes on by itself', async () => {
    await inRequest(async () => {
        nameCaller('cus_1');
        const { traceId } = getCurrentScope().getPropagationContext();
        await forNobody(async () => {
            await Promise.resolve();
            expect(getCurrentScope().getPropagationContext().traceId).not.toBe(
                traceId,
            );
            expect(known().user).not.toHaveProperty('id', 'cus_1');
            expect(known().sdkProcessingMetadata).not.toHaveProperty(
                'normalizedRequest',
            );
        });
        expect(known().user).toEqual({ id: 'cus_1' });
    });
});

it('opens the connection that all counters share for nobody', async () => {
    const people: unknown[] = [];
    connectRedis.mockImplementation(async () => {
        people.push(known().user);
        return { isReady: true };
    });
    const counters = new LimitCounters(() => ({
        address: 'redis://example.test:6379',
        prefix: 'limit',
    }));
    await inRequest(async () => {
        nameCaller('cus_1');
        await counters.counterOf(LimitName.PagePassword);
        await counters.counterOf(LimitName.PagePassword);
        expect(known().user).toEqual({ id: 'cus_1' });
    });
    expect(people).toEqual([{}]);
});
