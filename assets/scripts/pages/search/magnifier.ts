import { Easing, play, whenEnded } from '~/scripts/motion';
import { MOTION_QUERY, on } from '~/scripts/utils';

enum MagnifierSelector {
    Magnifier = '[data-mino-search-magnifier]',
    Glass = '[data-mino-search-glass]',
}

const PICTURES = import.meta.glob<string>(
    [
        '~/icons/dishes/*.svg',
        '~/icons/drawings/burger.svg',
        '~/icons/drawings/bag.svg',
    ],
    { import: 'default', query: '?raw' },
);
const PICTURE_NAME = /icons\/(.+)\.svg$/;
const EMPTY_PLATE = 'dishes/empty-plate';
const PLATTER = 'dishes/platter';
const NO_DISH = 'drawings/bag';
const START = 'dishes/pizza';
const SWAP = { duration: 620, easing: Easing.Soft } as const;
const SHAKE = [0, -9, 8, -6, 4, 0];

const LOADERS = new Map(
    Object.entries(PICTURES).map(([path, load]) => [
        PICTURE_NAME.exec(path)?.[1] ?? path,
        load,
    ]),
);

function readDrawings(json: string | undefined): Map<string, string> {
    const parsed: unknown = json === undefined ? null : JSON.parse(json);

    return new Map(
        typeof parsed === 'object' && parsed !== null
            ? Object.entries(parsed).filter(
                  (entry): entry is [string, string] =>
                      typeof entry[1] === 'string',
              )
            : [],
    );
}

export class Magnifier {
    private readonly motion = window.matchMedia(MOTION_QUERY);

    private readonly drawings: Map<string, string>;

    private shown: string;

    private constructor(
        root: HTMLElement,
        private readonly element: HTMLElement,
        private readonly glass: HTMLElement,
    ) {
        this.drawings = readDrawings(element.dataset.minoSearchDrawings);
        this.shown = element.dataset.minoSearchDrawing ?? START;
        on('mino:search:suggested', ({ field, found, productIds, term }) => {
            if (root.contains(field)) {
                void this.follow(term, productIds, found);
            }
        });
    }

    public static mount(root: HTMLElement): Magnifier | null {
        const element = root.querySelector<HTMLElement>(
            MagnifierSelector.Magnifier,
        );
        const glass = element?.querySelector<HTMLElement>(
            MagnifierSelector.Glass,
        );

        return element && glass ? new Magnifier(root, element, glass) : null;
    }

    public reset(): Promise<void> {
        return this.show(this.element.dataset.minoSearchDrawing ?? START);
    }

    public async show(name: string): Promise<void> {
        const load = LOADERS.get(name);
        if (name === this.shown || !load) {
            return;
        }

        this.shown = name;
        const picture = await load();
        if (this.shown !== name) {
            return;
        }

        const previous = [...this.glass.children];
        const last = previous.at(-1);
        const next =
            last instanceof HTMLElement
                ? last.cloneNode()
                : document.createElement('span');
        if (!(next instanceof HTMLElement)) {
            return;
        }
        next.innerHTML = picture;
        this.glass.append(next);
        if (!this.motion.matches) {
            previous.forEach((dish) => dish.remove());

            return;
        }

        previous.slice(0, -1).forEach((dish) => dish.remove());
        play(next, [{ transform: 'translateX(140%) rotate(24deg)' }], SWAP);
        if (last) {
            whenEnded(
                play(
                    last,
                    [
                        { transform: 'none' },
                        { transform: 'translateX(-140%) rotate(-24deg)' },
                    ],
                    { ...SWAP, fill: 'forwards' },
                ),
                () => last.remove(),
            );
        }
    }

    private async follow(
        term: string,
        productIds: readonly string[],
        found: number,
    ): Promise<void> {
        if (term === '') {
            await this.reset();
        } else if (found === 0) {
            await this.show(EMPTY_PLATE);
            this.shake();
        } else {
            await this.show(this.mostFound(productIds));
        }
    }

    private mostFound(productIds: readonly string[]): string {
        const counts = new Map<string, number>();
        for (const id of productIds) {
            const drawing = this.drawings.get(id) ?? PLATTER;
            counts.set(drawing, (counts.get(drawing) ?? 0) + 1);
        }

        return (
            [...counts].sort(
                ([, first], [, second]) => second - first,
            )[0]?.[0] ?? NO_DISH
        );
    }

    private shake(): void {
        if (this.motion.matches) {
            play(
                this.element,
                SHAKE.map((degrees) => ({ rotate: `${String(degrees)}deg` })),
                { duration: 700, easing: 'ease-in-out' },
            );
        }
    }
}
