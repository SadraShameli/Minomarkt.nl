import { ActiveMarker } from '~/scripts/components/active-marker';
import { fold } from '~/scripts/utils';

const SELECTORS = {
    contents: '[data-mino-legal-contents]',
    toggle: '[data-mino-legal-toggle]',
    navigation: '[data-mino-legal-navigation]',
    link: 'a[href^="#"]',
} as const;

const MARKER_CLASSES = {
    marker: 'mino-legal__marker',
    moving: 'mino-legal__marker--moving',
    marked: 'mino-legal__navigation--marked',
} as const;

const READING_LINE = 200;
const LIST_MARGIN = 14;

interface LegalEntry {
    link: HTMLAnchorElement;
    heading: HTMLElement;
}

function readEntries(navigation: HTMLElement): LegalEntry[] {
    const entries: LegalEntry[] = [];
    for (const link of navigation.querySelectorAll<HTMLAnchorElement>(
        SELECTORS.link,
    )) {
        const heading = document.getElementById(
            decodeURIComponent(link.hash.slice(1)),
        );
        if (heading) {
            entries.push({ link, heading });
        }
    }
    return entries;
}

export class LegalContents {
    private readonly marker: ActiveMarker;

    private active: LegalEntry;

    private constructor(
        private readonly contents: HTMLElement,
        private readonly toggle: HTMLButtonElement,
        navigation: HTMLElement,
        private readonly entries: LegalEntry[],
        private readonly first: LegalEntry,
    ) {
        this.active = this.current();
        this.active.link.setAttribute('aria-current', 'true');
        this.marker = new ActiveMarker(
            navigation,
            this.active.link,
            MARKER_CLASSES,
        );
        this.reveal();

        toggle.addEventListener('click', () => {
            const opens = toggle.getAttribute('aria-expanded') !== 'true';
            this.expand(opens);
            fold({
                box: contents,
                opens,
                show: (visible) => {
                    navigation.style.display = visible ? 'block' : 'none';
                },
                settle: () => {
                    navigation.style.removeProperty('display');
                },
            });
        });
        for (const { link } of entries) {
            link.addEventListener('click', () => {
                this.expand(false);
            });
        }
        window.addEventListener(
            'scroll',
            () => {
                this.follow();
            },
            { passive: true },
        );
    }

    public static mount(): void {
        const contents = document.querySelector<HTMLElement>(
            SELECTORS.contents,
        );
        const toggle = contents?.querySelector<HTMLButtonElement>(
            SELECTORS.toggle,
        );
        const navigation = contents?.querySelector<HTMLElement>(
            SELECTORS.navigation,
        );
        if (!contents || !toggle || !navigation) {
            return;
        }
        const entries = readEntries(navigation);
        const [first] = entries;
        if (first) {
            new LegalContents(contents, toggle, navigation, entries, first);
        }
    }

    private expand(open: boolean): void {
        this.toggle.setAttribute('aria-expanded', String(open));
    }

    private current(): LegalEntry {
        const page = document.documentElement;
        const atEnd =
            window.innerHeight + window.scrollY >= page.scrollHeight - 2;
        const passed = atEnd
            ? this.entries.at(-1)
            : this.entries.findLast(
                  ({ heading }) =>
                      heading.getBoundingClientRect().top < READING_LINE,
              );
        return passed ?? this.first;
    }

    private follow(): void {
        const current = this.current();
        if (current === this.active) {
            return;
        }
        this.active.link.removeAttribute('aria-current');
        current.link.setAttribute('aria-current', 'true');
        this.active = current;
        this.marker.moveTo(current.link);
        this.reveal();
    }

    private reveal(): void {
        const list = this.contents.getBoundingClientRect();
        const link = this.active.link.getBoundingClientRect();
        const above = link.top - LIST_MARGIN - list.top;
        const below = link.bottom + LIST_MARGIN - list.bottom;
        if (above < 0) {
            this.contents.scrollTop += above;
        } else if (below > 0) {
            this.contents.scrollTop += below;
        }
    }
}
