import type { Entrances } from '~/scripts/motion';

import { ActiveMarker } from '~/scripts/components/active-marker';
import { fold, nameInHash } from '~/scripts/utils';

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

const LEAVING_CLASS = 'mino-contents--leaving';
const READING_LINE = 200;
const READING_SHARE = 0.3;
const LEAVING_MARGIN = 4;
const LAST_SEEN = 120;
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
        const heading = document.getElementById(nameInHash(link.hash));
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
        this.leave();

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

    public static mount(entrances: Entrances | null): void {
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
        const line = this.readingLine();

        return this.entries.findLast(
            ({ heading }) => heading.getBoundingClientRect().top < line,
        );
    }

    private readingLine(): number {
        const screen = window.innerHeight;
        const line = Math.max(READING_LINE, screen * READING_SHARE);
        const last = this.entries.at(-1);
        if (!last) {
            return line;
        }
        const left = Math.min(
            document.documentElement.scrollHeight - screen - window.scrollY,
            this.scrollBeforeLeaving() - LAST_SEEN,
        );
        const lastAtEnd = last.heading.getBoundingClientRect().top - left;

        return line + Math.max(0, lastAtEnd + 1 - line - left);
    }

    private scrollBeforeLeaving(): number {
        const { parentElement } = this.contents;
        const resting = this.restingTop();
        if (!parentElement || Number.isNaN(resting)) {
            return Infinity;
        }

        return (
            parentElement.getBoundingClientRect().bottom -
            resting -
            this.contents.offsetHeight
        );
    }

    private restingTop(): number {
        return parseFloat(getComputedStyle(this.contents).top);
    }

    private leave(): void {
        const resting = this.restingTop();
        const { top } = this.contents.getBoundingClientRect();
        this.contents.classList.toggle(
            LEAVING_CLASS,
            top < resting - LEAVING_MARGIN,
        );
    }

    private follow(): void {
        this.leave();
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
