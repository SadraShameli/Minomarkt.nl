import {
    Easing,
    initDrawingHovers,
    play,
    playDrawings,
} from '~/scripts/motion';
import { MOTION_QUERY } from '~/scripts/utils';

enum BarSelector {
    Bar = '[data-mino-catalogue-bar]',
    Category = '[data-mino-catalogue-sheet-open]',
    Loupe = '[data-mino-catalogue-loupe]',
    Search = '[data-mino-catalogue-bar-search]',
    Input = '[data-mino-list-input]',
    Close = '[data-mino-catalogue-search-close]',
    Footer = '.mino-footer',
}

const HIDDEN_CLASS = 'mino-catalogue-bar--hidden';
const KEYBOARD_PROPERTY = '--keyboard';
const FOOTER_SHARE = 0.6;
const ESCAPE = 'Escape';

export class CatalogueBar {
    private readonly motion = window.matchMedia(MOTION_QUERY);

    private readonly footer = document.querySelector(BarSelector.Footer);

    private constructor(
        private readonly bar: HTMLElement,
        private readonly category: HTMLElement,
        private readonly loupe: HTMLElement,
        private readonly search: HTMLFormElement,
        private readonly input: HTMLInputElement,
        private readonly opened: () => void,
        private readonly cleared: (search: HTMLFormElement) => void,
    ) {
        loupe.addEventListener('click', () => this.openSearch());
        search
            .querySelector(BarSelector.Close)
            ?.addEventListener('click', () => this.closeSearch());
        input.addEventListener('keydown', (event) => {
            if (event.key === ESCAPE) {
                event.preventDefault();
                this.closeSearch();
            }
        });
        const follow = (): void => this.follow();
        window.addEventListener('scroll', follow, { passive: true });
        window.addEventListener('resize', follow);
        const rise = (): void => this.riseAboveKeyboard();
        window.visualViewport?.addEventListener('resize', rise);
        window.visualViewport?.addEventListener('scroll', rise);
        initDrawingHovers(bar);
        this.showSearch(!search.hidden);
        this.follow();
    }

    public static mount(events: {
        opened: () => void;
        cleared: (search: HTMLFormElement) => void;
    }): CatalogueBar | null {
        const bar = document.querySelector<HTMLElement>(BarSelector.Bar);
        const category = bar?.querySelector<HTMLElement>(BarSelector.Category);
        const loupe = bar?.querySelector<HTMLElement>(BarSelector.Loupe);
        const search = bar?.querySelector<HTMLFormElement>(BarSelector.Search);
        const input = search?.querySelector<HTMLInputElement>(
            BarSelector.Input,
        );

        return bar && category && loupe && search && input
            ? new CatalogueBar(
                  bar,
                  category,
                  loupe,
                  search,
                  input,
                  events.opened,
                  events.cleared,
              )
            : null;
    }

    public get isSearching(): boolean {
        return this.search.contains(document.activeElement);
    }

    public update(next: ParentNode): void {
        const category = next.querySelector<HTMLElement>(BarSelector.Category);
        if (
            category &&
            category.dataset.minoCatalogueDrawing !==
                this.category.dataset.minoCatalogueDrawing
        ) {
            this.category.dataset.minoCatalogueDrawing =
                category.dataset.minoCatalogueDrawing;
            this.category.replaceChildren(...category.childNodes);
            if (this.motion.matches) {
                playDrawings(this.category);
            }
        } else if (category) {
            this.category.replaceChildren(...category.childNodes);
        }

        const search = next.querySelector<HTMLElement>(BarSelector.Search);
        if (search && !this.isSearching) {
            this.showSearch(!search.hidden);
        }
    }

    private openSearch(): void {
        this.showSearch(true);
        this.input.focus({ preventScroll: true });
        if (this.motion.matches) {
            play(
                this.search,
                [
                    {
                        clipPath: 'inset(0 0 0 80% round 26px 26px 0 0)',
                        opacity: 0,
                    },
                    { clipPath: 'inset(0 round 26px 26px 0 0)', opacity: 1 },
                ],
                { duration: 320, easing: Easing.Soft },
            );
        }
        this.opened();
    }

    private closeSearch(): void {
        const hadTerm = this.input.value !== '';
        this.input.value = '';
        this.showSearch(false);
        this.loupe.focus({ preventScroll: true });
        if (hadTerm) {
            this.cleared(this.search);
        }
    }

    private showSearch(isOpen: boolean): void {
        this.search.hidden = !isOpen;
        for (const part of this.bar.children) {
            if (part !== this.search) {
                part.toggleAttribute('inert', isOpen);
            }
        }
    }

    private follow(): void {
        const top =
            this.footer?.getBoundingClientRect().top ??
            Number.POSITIVE_INFINITY;
        const isHidden =
            !this.isSearching && top < window.innerHeight * FOOTER_SHARE;
        this.bar.classList.toggle(HIDDEN_CLASS, isHidden);
        this.bar.inert = isHidden;
    }

    private riseAboveKeyboard(): void {
        const view = window.visualViewport;
        if (view) {
            const covered = window.innerHeight - view.height - view.offsetTop;
            this.bar.style.setProperty(
                KEYBOARD_PROPERTY,
                `${String(Math.max(0, Math.round(covered)))}px`,
            );
        }
    }
}
