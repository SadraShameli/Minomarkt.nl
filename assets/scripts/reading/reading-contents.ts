import type { Entrances } from '~/scripts/motion';

import { ActiveMarker } from '~/scripts/components/active-marker';
import { fold } from '~/scripts/utils';

const SELECTORS = {
    contents: '[data-mino-contents]',
    toggle: '[data-mino-contents-toggle]',
    navigation: '[data-mino-contents-navigation]',
    link: 'a[href^="#"]',
} as const;

const MARKER_CLASSES = {
    marker: 'mino-contents__marker',
    moving: 'mino-contents__marker--moving',
    marked: 'mino-contents__navigation--marked',
} as const;

const READING_LINE = 200;
const LIST_MARGIN = 14;
const LONGEST_LANDING = 1500;

interface ContentsEntry {
    link: HTMLAnchorElement;
    heading: HTMLElement;
}

function readEntries(navigation: HTMLElement): ContentsEntry[] {
    const entries: ContentsEntry[] = [];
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

export class ReadingContents {
    private readonly marker: ActiveMarker;

    private active: ContentsEntry;

    private chosen: ContentsEntry | null = null;

    private landing = 0;

    private constructor(
        private readonly contents: HTMLElement,
        private readonly toggle: HTMLButtonElement,
        navigation: HTMLElement,
        private readonly entries: ContentsEntry[],
        private readonly first: ContentsEntry,
        private readonly text: HTMLElement,
        private readonly entrances: Entrances | null,
    ) {
        this.active = this.passed() ?? first;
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
        for (const entry of entries) {
            entry.link.addEventListener('click', () => {
                this.expand(false);
                this.choose(entry);
            });
        }
        window.addEventListener('scrollend', () => {
            this.land();
        });
        window.addEventListener(
            'scroll',
            () => {
                this.follow();
            },
            { passive: true },
        );
        window.addEventListener('resize', () => {
            this.follow();
        });
    }

    public static mount(text: HTMLElement, entrances: Entrances | null): void {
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
            new ReadingContents(
                contents,
                toggle,
                navigation,
                entries,
                first,
                text,
                entrances,
            );
        }
    }

    private expand(open: boolean): void {
        this.toggle.setAttribute('aria-expanded', String(open));
    }

    private choose(entry: ContentsEntry): void {
        this.chosen = entry;
        window.clearTimeout(this.landing);
        this.landing = window.setTimeout(() => {
            this.landing = 0;
        }, LONGEST_LANDING);
        this.follow();
    }

    private land(): void {
        if (this.landing === 0) {
            return;
        }
        window.clearTimeout(this.landing);
        this.landing = 0;
        if (this.chosen) {
            this.entrances?.replay(this.chosen.heading);
        }
    }

    private passed(): ContentsEntry | undefined {
        const screen = window.innerHeight;
        const left = this.text.getBoundingClientRect().bottom - screen;
        const line = Math.min(
            screen,
            READING_LINE + Math.max(0, screen - READING_LINE - left),
        );

        return this.entries.findLast(
            ({ heading }) => heading.getBoundingClientRect().top < line,
        );
    }

    private follow(): void {
        if (this.landing === 0) {
            this.chosen = null;
        }
        const current = this.chosen ?? this.passed() ?? this.first;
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
