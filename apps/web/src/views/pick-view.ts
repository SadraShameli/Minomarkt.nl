import { PageLink } from '~/content/utilities/page-link-list';
import { PageBlock, SCREEN_BLOCKS } from '~/content/utilities/screen-blocks';
import type { PageLinksView } from '~/server/content/page-links';
import type { ClosedPage, OpenPage, PageView } from '~/server/content/pages';

export const ViewName = {
    About: 'about',
    Catering: 'catering',
    Contact: 'contact',
    Home: 'home',
    KnowledgeBase: 'knowledge-base',
    Legal: 'legal',
    Menu: 'menu',
    Password: 'password',
    Plain: 'plain',
    Screen: 'screen',
    Store: 'store',
} as const;

export type ViewName = (typeof ViewName)[keyof typeof ViewName];

export type OpenViewName = Exclude<ViewName, typeof ViewName.Password>;

const VIEW_OF_PAGE_BLOCK: readonly (readonly [string, OpenViewName])[] = [
    [PageBlock.Home, ViewName.Home],
    [PageBlock.Catering, ViewName.Catering],
    [PageBlock.Contact, ViewName.Contact],
];

const VIEW_OF_LINK: readonly (readonly [PageLink, OpenViewName])[] = [
    [PageLink.Shop, ViewName.Store],
    [PageLink.About, ViewName.About],
    [PageLink.Articles, ViewName.KnowledgeBase],
    [PageLink.Menu, ViewName.Menu],
    [PageLink.Privacy, ViewName.Legal],
    [PageLink.Cookies, ViewName.Legal],
];

const VIEW_OF_BLOCK: readonly (readonly [string, OpenViewName])[] = [
    ['knowledge-base', ViewName.KnowledgeBase],
    ['menu-book', ViewName.Menu],
];

export function pickView(
    page: ClosedPage,
    links: PageLinksView,
): typeof ViewName.Password;
export function pickView(page: OpenPage, links: PageLinksView): OpenViewName;
export function pickView(page: PageView, links: PageLinksView): ViewName {
    if (page.needsPassword) {
        return ViewName.Password;
    }
    const slugs = page.blocks.map(({ blockType }) => blockType);
    const own = VIEW_OF_PAGE_BLOCK.find(([slug]) => slugs.includes(slug));
    if (own !== undefined) {
        return own[1];
    }
    const chosen = VIEW_OF_LINK.find(([link]) => links[link]?.id === page.id);
    if (chosen !== undefined) {
        return chosen[1];
    }
    if (slugs.some((slug) => SCREEN_BLOCKS.includes(slug))) {
        return ViewName.Screen;
    }
    const known = VIEW_OF_BLOCK.find(([slug]) => slugs.includes(slug));
    return known === undefined ? ViewName.Plain : known[1];
}
