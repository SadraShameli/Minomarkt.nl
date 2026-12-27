import { init } from '@sentry/bun';
import {
    getCurrentScope,
    getIsolationScope,
    withIsolationScope,
} from '@sentry/core';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { forgetHeaders, nameCaller, withoutCaller } from '../src/caller.ts';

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
        await withoutCaller(async () => {
            await Promise.resolve();
            expect(known().user).not.toHaveProperty('id', 'cus_1');
            expect(known().sdkProcessingMetadata).not.toHaveProperty(
                'normalizedRequest',
            );
        });
        expect(known().user).toEqual({ id: 'cus_1' });
    });
});
