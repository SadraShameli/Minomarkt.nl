import { play, whenEnded } from '~/scripts/motion';
import { MOTION_QUERY } from '~/scripts/utils';

interface Places {
    card: DOMRect;
    title: DOMRect | null;
    parts: ReadonlyMap<HTMLElement, number>;
}

const DURATION = 420;
const ENTER_DELAY = 110;
const ENTER_DISTANCE = 18;

export class CardGlide {
    public constructor(
        private readonly card: HTMLElement,
        private readonly form: HTMLElement,
        private readonly title: HTMLElement | null,
    ) {}

    public run(change: () => void, direction: 1 | -1): void {
        if (!window.matchMedia(MOTION_QUERY).matches) {
            change();
            return;
        }

        const before = this.places();
        change();
        const after = this.places();
        this.moveTitle(before.title, after.title);
        this.moveCard(before.card, after.card);
        for (const [part, top] of after.parts) {
            const previous = before.parts.get(part);
            if (previous === undefined) {
                play(
                    part,
                    [
                        {
                            opacity: 0,
                            translate: `0 ${String(direction * ENTER_DISTANCE)}px`,
                        },
                    ],
                    { delay: ENTER_DELAY, duration: DURATION },
                );
            } else if (previous !== top) {
                play(part, [{ translate: `0 ${String(previous - top)}px` }], {
                    duration: DURATION,
                });
            }
        }
    }

    private places(): Places {
        const card = this.card.getBoundingClientRect();
        const parts = [...this.card.children, ...this.form.children].filter(
            (part): part is HTMLElement =>
                part instanceof HTMLElement &&
                part !== this.form &&
                part.offsetHeight > 0,
        );

        return {
            card,
            parts: new Map(
                parts.map((part) => [
                    part,
                    part.getBoundingClientRect().top - card.top,
                ]),
            ),
            title: this.title?.getBoundingClientRect() ?? null,
        };
    }

    private moveTitle(before: DOMRect | null, after: DOMRect | null): void {
        if (!this.title || !before || !after || after.height <= 1) {
            return;
        }

        const size = before.height > 1 ? before.height / after.height : 1;
        play(
            this.title,
            [
                {
                    scale: String(size),
                    transformOrigin: '0 0',
                    translate: `0 ${String(before.top - after.top)}px`,
                },
                { scale: '1', transformOrigin: '0 0', translate: '0 0' },
            ],
            { duration: DURATION },
        );
    }

    private moveCard(before: DOMRect, after: DOMRect): void {
        this.card.style.overflow = 'clip';
        const glide = play(
            this.card,
            [
                {
                    height: `${String(before.height)}px`,
                    translate: `0 ${String(before.top - after.top)}px`,
                },
                { height: `${String(after.height)}px`, translate: '0 0' },
            ],
            { duration: DURATION },
        );
        whenEnded(glide, () => {
            this.card.style.overflow = '';
        });
    }
}
