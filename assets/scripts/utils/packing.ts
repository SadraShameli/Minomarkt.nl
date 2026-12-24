import bagBack from '~/icons/packing/bag-back.svg?raw';
import bagFront from '~/icons/packing/bag-front.svg?raw';
import burger from '~/icons/packing/burger.svg?raw';
import can from '~/icons/packing/can.svg?raw';
import envelopeBack from '~/icons/packing/envelope-back.svg?raw';
import envelopeFront from '~/icons/packing/envelope-front.svg?raw';
import letter from '~/icons/packing/letter.svg?raw';
import mapBack from '~/icons/packing/map-back.svg?raw';
import mapFront from '~/icons/packing/map-front.svg?raw';
import pin from '~/icons/packing/pin.svg?raw';
import pizza from '~/icons/packing/pizza.svg?raw';

import { MOTION_QUERY } from './media';

export enum Package {
    Bag = 'bag',
    Letter = 'letter',
    Map = 'map',
}

export enum Outcome {
    Done = 'done',
    Failed = 'failed',
    Left = 'left',
}

enum Phase {
    Busy = 'busy',
    Leaving = 'leaving',
}

interface Scene {
    back: string;
    front: string;
    things: readonly string[];
}

const SCENES: Readonly<Record<Package, Scene>> = {
    [Package.Bag]: {
        back: bagBack,
        front: bagFront,
        things: [pizza, burger, can],
    },
    [Package.Letter]: {
        back: envelopeBack,
        front: envelopeFront,
        things: [letter, letter, letter],
    },
    [Package.Map]: { back: mapBack, front: mapFront, things: [pin, pin, pin] },
};
const PACKS = '.mino-action:not(.mino-action--link), .mino-map-waiting__button';
const UNSEEN = '.visually-hidden, [hidden]';
const BLOCK = 'mino-packing';
const HOST_CLASS = 'mino-packing-host';
const PLACED_CLASS = 'mino-packing-host--placed';
const LAYOUT = [
    'align-items',
    'column-gap',
    'display',
    'grid-template-columns',
    'justify-content',
    'padding',
] as const;
const SHARE = { gap: 0.13, edge: 0.2, width: 0.56 } as const;
const LEAST_SCALE = 0.78;
const SLOW = 3800;
const STAY: Readonly<Record<Outcome, number>> = {
    [Outcome.Done]: 1000,
    [Outcome.Failed]: 1700,
    [Outcome.Left]: 0,
};
const LEAVE = 380;

const packings = new WeakMap<HTMLElement, Packing>();

function layer(name: string, html = ''): HTMLElement {
    const element = document.createElement('span');
    element.className = `${BLOCK}__${name}`;
    element.innerHTML = html;

    return element;
}

function spanOf(host: HTMLElement): { left: number; width: number } {
    const sides = Array.from(host.childNodes)
        .filter((node) => !(node instanceof Element && node.matches(UNSEEN)))
        .map((node) => {
            const range = document.createRange();
            range.selectNode(node);

            return range.getBoundingClientRect();
        })
        .filter(({ width }) => width > 0);
    const left = Math.min(...sides.map((side) => side.left));
    const right = Math.max(...sides.map((side) => side.right));

    return sides.length > 0
        ? { left, width: right - left }
        : { left: host.getBoundingClientRect().left, width: 1 };
}

class Packing {
    private readonly root = document.createElement('span');

    private readonly word = layer('word');

    private readonly moves = window.matchMedia(MOTION_QUERY).matches;

    private middle = 0;

    private timer = 0;

    public constructor(
        private readonly host: HTMLElement,
        kind: Package,
    ) {
        const { back, front, things } = SCENES[kind];
        const place = layer('place');
        place.append(
            layer('back', back),
            ...things.map((thing) => layer('thing', thing)),
            layer('front', front),
        );
        const words = this.copyOfWords();
        this.root.className = `${BLOCK} ${BLOCK}--${kind}`;
        this.root.setAttribute('aria-hidden', 'true');
        this.measure();
        this.root.append(words, this.word, place);
        host.classList.toggle(
            PLACED_CLASS,
            getComputedStyle(host).position === 'static',
        );
        host.append(this.root);
        host.classList.add(HOST_CLASS);
        this.enter(Phase.Busy);
        if (!this.moves) {
            this.say(window.MinoData.i18n.packing.busy);
        }
        this.timer = window.setTimeout(
            () => this.say(window.MinoData.i18n.packing.slow),
            SLOW,
        );
    }

    public finish(outcome: Outcome): void {
        window.clearTimeout(this.timer);
        if (outcome === Outcome.Left) {
            this.leave();

            return;
        }

        this.enter(outcome);
        this.say(window.MinoData.i18n.packing[outcome]);
        this.timer = window.setTimeout(() => this.leave(), STAY[outcome]);
    }

    public remove(): void {
        window.clearTimeout(this.timer);
        this.root.remove();
        this.host.classList.remove(HOST_CLASS, PLACED_CLASS);
        packings.delete(this.host);
    }

    private leave(): void {
        this.enter(Phase.Leaving);
        this.word.textContent = '';
        this.timer = window.setTimeout(() => this.remove(), LEAVE);
    }

    private enter(phase: Phase | Outcome): void {
        this.root.dataset.minoPacking = phase;
    }

    private say(text: string): void {
        this.word.textContent = text;
        const isBeside =
            this.moves && this.root.dataset.minoPacking !== Outcome.Failed;
        if (isBeside) {
            const { center, start } = this.place(
                this.word.offsetWidth,
                this.middle,
            );
            this.set({
                center: `${String(center)}px`,
                left: `${String(start)}px`,
            });
        } else {
            this.set({ center: `${String(this.middle)}px` });
        }
    }

    private copyOfWords(): HTMLElement {
        const words = layer('words');
        words.append(
            ...Array.from(this.host.childNodes, (node) => node.cloneNode(true)),
        );
        const style = getComputedStyle(this.host);
        for (const property of LAYOUT) {
            words.style.setProperty(property, style.getPropertyValue(property));
        }

        return words;
    }

    private measure(): void {
        const { left, width } = spanOf(this.host);
        const middle =
            left - this.host.getBoundingClientRect().left + width / 2;
        const { center, scale, start } = this.place(width, middle);
        this.set({
            center: `${String(center)}px`,
            height: `${String(this.host.offsetHeight)}px`,
            left: `${String(start)}px`,
            middle: `${String(middle)}px`,
            scale: String(scale),
            shift: `${String(center - middle)}px`,
            size: `${String(this.host.offsetHeight * SHARE.width)}px`,
        });
        this.middle = middle;
    }

    private place(
        width: number,
        middle: number,
    ): { center: number; scale: number; start: number } {
        const { offsetHeight, offsetWidth } = this.host;
        const size = offsetHeight * SHARE.width;
        const gap = offsetHeight * SHARE.gap;
        const edge = offsetHeight * SHARE.edge;
        const scale = Math.max(
            LEAST_SCALE,
            Math.min(1, (offsetWidth - 2 * edge - gap - size) / width),
        );
        const group = width * scale + gap + size;
        const start = Math.max(
            edge,
            Math.min(middle - group / 2, offsetWidth - edge - group),
        );

        return {
            center: start + (width * scale) / 2,
            scale,
            start: start + width * scale + gap,
        };
    }

    private set(values: Readonly<Record<string, string>>): void {
        for (const [name, value] of Object.entries(values)) {
            this.root.style.setProperty(`--packing-${name}`, value);
        }
    }
}

export function pack(
    host: HTMLElement,
    kind: Package,
): (outcome: Outcome) => void {
    packings.get(host)?.remove();
    if (!host.matches(PACKS) || host.offsetWidth === 0) {
        return () => undefined;
    }

    const packing = new Packing(host, kind);
    packings.set(host, packing);

    return (outcome) => {
        if (packings.get(host) === packing) {
            packing.finish(outcome);
        }
    };
}

export function unpackCopy(copy: ParentNode): void {
    for (const root of copy.querySelectorAll(`.${BLOCK}`)) {
        root.remove();
    }
    for (const host of copy.querySelectorAll(`.${HOST_CLASS}`)) {
        host.classList.remove(HOST_CLASS, PLACED_CLASS);
    }
}
