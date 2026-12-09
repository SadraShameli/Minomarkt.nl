enum AccordionSelector {
    Root = '[data-mino-menu-accordion]',
    Group = '[data-mino-menu-group]',
    Summary = '[data-mino-menu-summary]',
    Contents = '[data-mino-menu-contents]',
}

class InvalidAccordionMarkup extends Error {
    public constructor() {
        super('A navigation accordion requires a summary and contents.');
    }
}

class AccordionGroup {
    private static readonly duration = 240;
    private static readonly easing = 'cubic-bezier(0.33, 1, 0.68, 1)';
    private animation: Animation | null = null;
    private expanded: boolean;

    public constructor(
        private readonly element: HTMLDetailsElement,
        private readonly summary: HTMLElement,
        private readonly contents: HTMLElement,
        private readonly reducedMotion: MediaQueryList,
        select: (group: AccordionGroup) => void,
    ) {
        this.expanded = element.open;
        element.removeAttribute('name');
        this.reflect();
        summary.addEventListener('click', (event) => {
            event.preventDefault();
            select(this);
        });
        element.addEventListener('toggle', () => {
            if (!this.animation) {
                this.expanded = element.open;
                this.reflect();
            }
        });
    }

    public isExpanded(): boolean {
        return this.expanded;
    }

    public setExpanded(expanded: boolean): void {
        if (expanded === this.expanded) {
            return;
        }

        const from = this.element.getBoundingClientRect().height;
        this.animation?.cancel();
        this.animation = null;
        this.expanded = expanded;
        this.reflect();

        if (this.reducedMotion.matches) {
            this.element.open = expanded;
            return;
        }

        this.element.open = true;
        const border = this.element.offsetHeight - this.element.clientHeight;
        const to = expanded
            ? this.element.getBoundingClientRect().height
            : this.summary.getBoundingClientRect().height + border;
        const animation = this.element.animate(
            { height: [`${from}px`, `${to}px`] },
            {
                duration: AccordionGroup.duration,
                easing: AccordionGroup.easing,
                fill: 'both',
            },
        );
        this.animation = animation;
        animation.onfinish = () => {
            if (this.animation === animation) {
                this.element.open = this.expanded;
                this.animation = null;
                animation.cancel();
            }
        };
    }

    private reflect(): void {
        this.summary.setAttribute('aria-expanded', String(this.expanded));
        this.contents.inert = !this.expanded;
    }
}

export class NavigationAccordion {
    private readonly groups: AccordionGroup[] = [];
    private readonly reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
    );

    public constructor(root: HTMLElement) {
        for (const element of root.querySelectorAll<HTMLDetailsElement>(
            AccordionSelector.Group,
        )) {
            const summary = element.querySelector<HTMLElement>(
                AccordionSelector.Summary,
            );
            const contents = element.querySelector<HTMLElement>(
                AccordionSelector.Contents,
            );
            if (!summary || !contents) {
                throw new InvalidAccordionMarkup();
            }
            this.groups.push(
                new AccordionGroup(
                    element,
                    summary,
                    contents,
                    this.reducedMotion,
                    (group) => this.select(group),
                ),
            );
        }
    }

    private select(selected: AccordionGroup): void {
        const expanded = !selected.isExpanded();
        for (const group of this.groups) {
            group.setExpanded(group === selected && expanded);
        }
    }
}

function initNavigationAccordions(): void {
    for (const root of document.querySelectorAll<HTMLElement>(
        AccordionSelector.Root,
    )) {
        new NavigationAccordion(root);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNavigationAccordions);
} else {
    initNavigationAccordions();
}
