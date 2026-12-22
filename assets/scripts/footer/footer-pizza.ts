import { loadDrawing } from '~/scripts/missing/drawings';
import { DESKTOP_QUERY, whenNearViewport } from '~/scripts/utils';

export interface FooterPizzaElements {
    roller: HTMLElement;
    dish: HTMLElement;
    links: readonly HTMLElement[];
    aside: HTMLElement;
}

interface Roll {
    size: number;
    from: number;
    to: number;
}

const READY_CLASS = 'mino-footer__roller--ready';
const EDGE_ROOM = 12;
const REST_ROOM = 40;
const REST_SIZE = { max: 190, min: 100 } as const;
const PASS_SIZE = { desktop: 72, phone: 56 } as const;

export class FooterPizza {
    private readonly desktop = window.matchMedia(DESKTOP_QUERY);

    public constructor(private readonly elements: FooterPizzaElements) {}

    public start(): void {
        const { roller } = this.elements;
        const url = roller.dataset.minoFooterRoller ?? '';
        this.measure();
        window.addEventListener('resize', () => this.measure());
        window.addEventListener('load', () => this.measure());
        whenNearViewport(roller, () => void this.show(url));
    }

    private async show(url: string): Promise<void> {
        const drawing = await loadDrawing(url);
        this.measure();
        this.elements.dish.append(drawing);
        this.elements.roller.classList.add(READY_CLASS);
    }

    private measure(): void {
        const { roller, dish } = this.elements;
        const { size, from, to } = this.roll(roller.getBoundingClientRect());
        const turn = ((to - from) / (Math.PI * size)) * 360;

        dish.style.setProperty('--footer-dish-size', `${size.toFixed(1)}px`);
        dish.style.setProperty('--footer-dish-from', `${from.toFixed(1)}px`);
        dish.style.setProperty('--footer-dish-to', `${to.toFixed(1)}px`);
        dish.style.setProperty('--footer-dish-turn', `${-turn.toFixed(1)}deg`);
    }

    private roll({ left }: DOMRect): Roll {
        const width = document.documentElement.clientWidth;
        const start = Math.max(
            ...this.elements.links.map(
                (link) => link.getBoundingClientRect().right,
            ),
        );
        const room = this.elements.aside.getBoundingClientRect().left - start;
        const rest = Math.min(REST_SIZE.max, room - REST_ROOM);
        if (this.desktop.matches && rest >= REST_SIZE.min) {
            return {
                from: -left - rest - EDGE_ROOM,
                size: rest,
                to: start + (room - rest) / 2 - left,
            };
        }

        const size = this.desktop.matches ? PASS_SIZE.desktop : PASS_SIZE.phone;

        return {
            from: -left - size - EDGE_ROOM,
            size,
            to: width - left + EDGE_ROOM,
        };
    }
}
