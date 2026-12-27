import { describe, expect, it } from 'vitest';

import {
    CacheName,
    isCacheName,
    pageCacheName,
} from '~/server/cache-names';

describe('cache names', () => {
    it('are the names of the contract', () => {
        expect(Object.values(CacheName)).toEqual([
            'menu',
            'settings',
            'hours',
            'content',
            'menus',
            'site',
            'redirects',
        ]);
        expect(pageCacheName('1')).toBe('page:1');
    });

    it('are told apart from other words', () => {
        expect(['menu', 'content', 'page:1'].every(isCacheName)).toBe(true);
        expect(['', 'page', 'page:', 'dish:1'].some(isCacheName)).toBe(false);
    });
});
