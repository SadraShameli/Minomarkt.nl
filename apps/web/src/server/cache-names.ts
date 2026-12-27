import type { Id } from '@minomarkt/shared/shapes/basics';

export const CacheName = {
    Menu: 'menu',
    Settings: 'settings',
    Hours: 'hours',
    Content: 'content',
    Menus: 'menus',
    Site: 'site',
    Redirects: 'redirects',
} as const;

export type CacheName = (typeof CacheName)[keyof typeof CacheName];

export function pageCacheName(id: Id): string {
    return `page:${id}`;
}

const ONE_PAGE = /^page:.+$/;

export function isCacheName(text: string): boolean {
    return (
        Object.values(CacheName).some((name) => name === text) ||
        ONE_PAGE.test(text)
    );
}
