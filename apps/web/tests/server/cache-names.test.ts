import { describe, expect, it } from 'vitest';

import {
    CacheName,
    categoryCacheName,
    dishCacheName,
    isCacheName,
    packageCacheName,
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
        expect(dishCacheName('1')).toBe('dish:1');
        expect(packageCacheName('1')).toBe('package:1');
        expect(categoryCacheName('1')).toBe('category:1');
        expect(pageCacheName('1')).toBe('page:1');
    });

    it('are told apart from other words', () => {
        expect(['menu', 'content', 'page:1'].every(isCacheName)).toBe(true);
        expect(['', 'page', 'page:', 'order:1'].some(isCacheName)).toBe(false);
    });
});
