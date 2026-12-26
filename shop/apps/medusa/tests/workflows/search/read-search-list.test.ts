import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    MedusaError,
} from '@medusajs/framework/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const LIST = 'test_site_v3';
const search = vi.fn();
const error = vi.fn();

const scope = {
    resolve: (name: string) =>
        name === ContainerRegistrationKeys.LOGGER ? { error } : { search },
} as unknown as MedusaContainer;

let readSearchList: (scope: MedusaContainer) => Promise<string | null>;

function answer(index: string) {
    return {
        hits: [],
        metadata: { skip: 0, take: 1, count: 0 },
        provider_metadata: { index },
    };
}

beforeEach(async () => {
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00.000Z') });
    vi.stubEnv('SHOP_MODE', 'test');
    vi.resetModules();
    search.mockReset().mockResolvedValue(answer(LIST));
    error.mockReset();
    ({ readSearchList } = await import(
        '../../../src/workflows/search/read-search-list.ts'
    ));
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

describe('the name of the list at Algolia', () => {
    it('is the one that answers now', async () => {
        await expect(readSearchList(scope)).resolves.toBe(LIST);
        expect(search).toHaveBeenCalledWith(
            expect.objectContaining({ entity: 'site' }),
        );
    });

    it('is kept for 60 seconds, and then read again', async () => {
        await Promise.all([readSearchList(scope), readSearchList(scope)]);
        search.mockResolvedValue(answer('test_site_v4'));
        vi.advanceTimersByTime(59_999);
        await expect(readSearchList(scope)).resolves.toBe(LIST);
        expect(search).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(1);
        await expect(readSearchList(scope)).resolves.toBe('test_site_v4');
    });

    it('is null without a list, and nobody is told', async () => {
        search.mockRejectedValue(
            new MedusaError(MedusaError.Types.NOT_FOUND, 'No list'),
        );
        await expect(readSearchList(scope)).resolves.toBeNull();
        expect(error).not.toHaveBeenCalled();
    });

    it.each([
        ['on a computer', 'local', LIST],
        ['for a live list on a test system', 'test', 'live_site_v3'],
    ])('is null %s', async (_name, mode, list) => {
        vi.stubEnv('SHOP_MODE', mode);
        search.mockResolvedValue(answer(list));
        await expect(readSearchList(scope)).resolves.toBeNull();
    });

    it('is null when Algolia refuses, and the log says so', async () => {
        search.mockRejectedValue(new Error('Refused'));
        await expect(readSearchList(scope)).resolves.toBeNull();
        expect(error).toHaveBeenCalledTimes(1);
    });

    it('is null after 2 seconds without an answer', async () => {
        search.mockReturnValue(new Promise(() => {}));
        const name = readSearchList(scope);
        await vi.advanceTimersByTimeAsync(2000);
        await expect(name).resolves.toBeNull();
        expect(error).toHaveBeenCalledTimes(1);
    });
});
