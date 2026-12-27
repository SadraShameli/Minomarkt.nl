import { HOME_ADDRESS } from '~/content/fields/address';
import { PageLink } from '~/content/page-link-list';
import { SCREEN_BLOCKS } from '~/content/screen-blocks';
import type {
    ClosedPage,
    OpenPage,
    PageLinksView,
    PageView,
} from '~/server/content';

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

const VIEW_OF_LINK: readonly (readonly [PageLink, OpenViewName])[] = [
    [PageLink.Shop, ViewName.Store],
    [PageLink.About, ViewName.About],
    [PageLink.Contact, ViewName.Contact],
    [PageLink.Catering, ViewName.Catering],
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
    if (page.address === HOME_ADDRESS) {
        return ViewName.Home;
    }
    const chosen = VIEW_OF_LINK.find(([link]) => links[link]?.id === page.id);
    if (chosen !== undefined) {
        return chosen[1];
    }
    const slugs = page.blocks.map(({ blockType }) => blockType);
    if (slugs.some((slug) => SCREEN_BLOCKS.includes(slug))) {
        return ViewName.Screen;
    }
    const known = VIEW_OF_BLOCK.find(([slug]) => slugs.includes(slug));
    return known === undefined ? ViewName.Plain : known[1];
}
