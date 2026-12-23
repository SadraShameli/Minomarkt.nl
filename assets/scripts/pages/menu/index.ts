import { DishList } from './dish-list';
import { DishSearch } from './dish-search';
import { MenuFilter } from './menu-filter';
import { MenuGuide } from './menu-guide';
import { initMenuIndex } from './menu-index';
import { initMoreText } from './more-text';

enum MenuSelector {
    Card = '[data-mino-menu-card]',
    Search = '[data-mino-list-form]',
    Guide = '[data-mino-menu-guide]',
    Index = '[data-mino-menu-index]',
    DishLink = 'a[data-mino-quick-view]',
}

const MOVES = ['keydown', 'pointerdown', 'touchstart', 'wheel'] as const;

function isPlainClick({
    altKey,
    ctrlKey,
    metaKey,
    shiftKey,
}: MouseEvent): boolean {
    return !(altKey || ctrlKey || metaKey || shiftKey);
}

function categoryOf(link: HTMLAnchorElement): string {
    const { origin, pathname } = window.location;

    return link.origin === origin && link.pathname === pathname
        ? decodeURIComponent(link.hash.slice(1))
        : '';
}

function followCategoryLinks(guide: MenuGuide, filter: MenuFilter): void {
    const goTo = (id: string): void => {
        if (document.getElementById(id)?.hidden === true) {
            filter.clear();
        }
        guide.jumpTo(id);
    };
    document.addEventListener('click', (event) => {
        const { target } = event;
        const link =
            target instanceof Element
                ? target.closest<HTMLAnchorElement>('a[href*="#"]')
                : null;
        const id = link && isPlainClick(event) ? categoryOf(link) : '';
        if (guide.has(id)) {
            event.preventDefault();
            if (link?.closest(MenuSelector.Index)) {
                filter.clear();
            }
            goTo(id);
        }
    });
    window.addEventListener('hashchange', () => {
        const id = decodeURIComponent(window.location.hash.slice(1));
        if (guide.has(id)) {
            goTo(id);
        }
    });
}

async function landOnLinkedCategory(
    card: HTMLElement,
    guide: MenuGuide | null,
    filter: MenuFilter,
): Promise<void> {
    let hasMoved = false;
    for (const name of MOVES) {
        window.addEventListener(
            name,
            () => {
                hasMoved = true;
            },
            { once: true, passive: true },
        );
    }
    await filter.restore();
    await document.fonts.ready;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!hasMoved && (guide?.has(id) || (id !== '' && id === card.id))) {
        guide?.land(id);
    }
}

export function init(root: HTMLElement): void {
    const card = root.querySelector<HTMLElement>(MenuSelector.Card);
    const form = card?.querySelector<HTMLFormElement>(MenuSelector.Search);
    const guideElement = card?.querySelector<HTMLElement>(MenuSelector.Guide);
    if (!card || !form || !guideElement) {
        return;
    }

    const dishes = new DishList(card);
    const guide = MenuGuide.mount(guideElement, dishes);
    const filter = new MenuFilter(
        card,
        form,
        DishSearch.mount(form),
        dishes,
        () => guide?.refresh(),
    );
    if (guide) {
        followCategoryLinks(guide, filter);
    }
    initMenuIndex(card);
    initMoreText(card);
    root.addEventListener('click', (event) => {
        if (
            !isPlainClick(event) &&
            event.target instanceof Element &&
            event.target.closest(MenuSelector.DishLink)
        ) {
            event.stopPropagation();
        }
    });
    void landOnLinkedCategory(card, guide, filter);
}
