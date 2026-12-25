import { MOTION_QUERY } from './media';
import {
    glideWidth,
    glideWords,
    glidingWidth,
    settledWidth,
    widthOfWords,
} from './width-glide';

enum Shape {
    Text = 'text',
    Box = 'box',
    Gone = 'gone',
    Dots = 'dots',
    Contents = 'contents',
}

enum Farewell {
    Text = 'leaving',
    Dots = 'arriving',
}

type Cover = ReadonlyMap<Element, Shape>;

interface Value {
    element: Element;
    inner: readonly Element[];
}

interface Measure extends Value {
    text: string;
    width: number;
}

const SHAPE_ATTRIBUTE = 'data-mino-skeleton';
const WRAPPER_ATTRIBUTE = 'data-mino-skeleton-wrapper';
const PART_ATTRIBUTE = 'data-mino-change';
const ROW_ATTRIBUTE = 'data-mino-cart-row';
const BREATHING = 'mino-skeleton';
const SHORTEST = 400;
const FADE_IN = 180;
const FADE_OUT = 380;
const ARRIVAL = 500;
const SETTLED = 50;
const BOXES = 'img, button, input, .mino-action, [data-mino-bars] > *';
const ORNAMENTS = 'svg, .mino-wishlist-toggle, .mino-photo-labels';
const LEFT_ALONE = 'nav, [hidden], .visually-hidden';
const AMOUNTS = '.woocommerce-Price-amount';
const WORDS = `${AMOUNTS}, mark`;
const BADGES = '[data-cart-count]';
const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const SPOKEN = '[aria-live], [role="status"]';
const WORD = /\p{L}{2}/u;
const VALUE = /((?:€\s?)?\d+(?:[.,]\d+)*)/u;

function isNear(element: Element): boolean {
    const { bottom, height, top } = element.getBoundingClientRect();

    return (
        height === 0 ||
        (bottom > -window.innerHeight && top < 2 * window.innerHeight)
    );
}

function badgeShapeOf(element: Element): Shape | null {
    if (
        element.childElementCount > 0 ||
        element.textContent.trim() === '' ||
        element.matches(BADGES)
    ) {
        return null;
    }

    const { backgroundColor, position } = getComputedStyle(element);
    if (backgroundColor === TRANSPARENT) {
        return null;
    }

    return position === 'absolute' ? Shape.Gone : Shape.Box;
}

function shapeOf(element: Element): Shape | null {
    if (element.matches(ORNAMENTS)) {
        return Shape.Gone;
    }

    if (element.matches(AMOUNTS)) {
        return Shape.Text;
    }

    return element.matches(BOXES) ? Shape.Box : badgeShapeOf(element);
}

function isWords(node: ChildNode): boolean {
    return (
        node instanceof Text || (node instanceof Element && node.matches(WORDS))
    );
}

function sentencesIn(element: Element): ChildNode[][] {
    const sentences: ChildNode[][] = [];
    let isOpen = false;
    for (const child of element.childNodes) {
        const isPart = isWords(child);
        if (isPart && isOpen) {
            sentences.at(-1)?.push(child);
        } else {
            sentences.push([child]);
        }
        isOpen = isPart;
    }

    return sentences;
}

function isSaying(node: ChildNode): boolean {
    return node.textContent?.trim() !== '';
}

function* partsOf(
    element: Element,
): Generator<readonly [readonly ChildNode[], Shape]> {
    for (const sentence of sentencesIn(element)) {
        const [child] = sentence;
        if (child && isWords(child)) {
            if (sentence.some(isSaying)) {
                yield [sentence.filter(isSaying), Shape.Text];
            }
        } else if (child instanceof Element && !child.matches(LEFT_ALONE)) {
            const shape = shapeOf(child);
            if (shape) {
                yield [[child], shape];
            } else if (isNear(child)) {
                yield* partsOf(child);
            }
        }
    }
}

function wrapped(words: readonly ChildNode[]): Element {
    const [first] = words;
    if (words.length === 1 && first instanceof Element) {
        return first;
    }

    const cover = document.createElement('span');
    cover.toggleAttribute(WRAPPER_ATTRIBUTE);
    first?.replaceWith(cover);
    cover.append(...words);

    return cover;
}

function coverContents(contents: Element): [Element, Shape][] {
    return [...partsOf(contents)].map(([words, shape]) => [
        wrapped(words),
        shape,
    ]);
}

function markShapeOf(element: Element): Shape {
    if (element.matches(BADGES)) {
        return Shape.Dots;
    }

    return element.hasChildNodes() ? Shape.Text : Shape.Box;
}

function splitValues(text: Text): void {
    const pieces = text.data.split(VALUE);
    if (pieces.length > 1) {
        text.replaceWith(
            ...pieces.map((piece, order) => {
                if (order % 2 === 0) {
                    return piece;
                }

                const cover = document.createElement('span');
                cover.toggleAttribute(WRAPPER_ATTRIBUTE);
                cover.textContent = piece;

                return cover;
            }),
        );
    }
}

function valuesIn(element: Element): Element[] {
    for (const child of Array.from(element.childNodes)) {
        if (child instanceof Text) {
            splitValues(child);
        }
    }

    return Array.from(element.children).flatMap((child) => {
        if (child.matches(`${AMOUNTS}, [${WRAPPER_ATTRIBUTE}]`)) {
            return [child];
        }

        return child.matches(ORNAMENTS) ? [] : valuesIn(child);
    });
}

function markParts(element: Element): [Element, Shape][] {
    const shape = markShapeOf(element);
    const values =
        shape === Shape.Text && WORD.test(element.textContent)
            ? valuesIn(element)
            : [];

    return values.length > 0
        ? values.map((value) => [value, shape])
        : [[element, shape]];
}

function* namedValues(
    marks: Iterable<Element>,
): Generator<readonly [string, Value]> {
    const amounts = new Map<string, number>();
    for (const mark of marks) {
        const row = mark
            .closest(`[${ROW_ATTRIBUTE}]`)
            ?.getAttribute(ROW_ATTRIBUTE);
        const place = JSON.stringify([row, mark.getAttribute(PART_ATTRIBUTE)]);
        const order = amounts.get(place) ?? 0;
        amounts.set(place, order + 1);
        const values = markParts(mark)
            .filter(([, shape]) => shape !== Shape.Box)
            .map(([element]) => element);
        if (values.some((value) => value !== mark)) {
            yield [
                JSON.stringify([place, order]),
                { element: mark, inner: values },
            ];
        }
        for (const [index, element] of values.entries()) {
            yield [
                JSON.stringify([place, order, index]),
                { element, inner: [] },
            ];
        }
    }
}

function measured({ element, inner }: Value): Measure {
    return {
        element,
        inner,
        text: element.textContent,
        width:
            inner.length > 0
                ? widthOfWords(element, inner)
                : settledWidth(element),
    };
}

function follow({ element, inner }: Value, known: Measure): void {
    if (inner.length > 0) {
        glideWords(element, inner, known.width);
    } else {
        glideWidth(element, glidingWidth(known.element) ?? known.width);
    }
}

function isChanged({ element }: Value, known: Measure): boolean {
    return (
        known.text !== element.textContent ||
        (known.element !== element && glidingWidth(known.element) !== null)
    );
}

function moves(): boolean {
    return window.matchMedia(MOTION_QUERY).matches;
}

const farewells = new WeakMap<Element, Animation>();

function enter(element: Element, shape: Shape, isNew: boolean): void {
    farewells.get(element)?.cancel();
    farewells.delete(element);
    element.setAttribute(SHAPE_ATTRIBUTE, shape);
    if (
        !isNew ||
        !moves() ||
        shape === Shape.Dots ||
        shape === Shape.Contents
    ) {
        return;
    }

    element.animate(
        [
            shape === Shape.Text
                ? {
                      backgroundColor: 'transparent',
                      opacity: 1,
                      webkitTextFillColor: 'currentcolor',
                  }
                : { opacity: 1 },
            {},
        ],
        { duration: FADE_IN, easing: 'ease-out' },
    );
}

function sayGoodbye(
    element: Element,
    farewell: Farewell,
    animation: Animation,
): void {
    element.setAttribute(SHAPE_ATTRIBUTE, farewell);
    farewells.set(element, animation);
    animation.addEventListener('finish', () => {
        farewells.delete(element);
        element.removeAttribute(SHAPE_ATTRIBUTE);
    });
}

function leave(element: Element): void {
    const shape = element.getAttribute(SHAPE_ATTRIBUTE);
    if (!moves() || shape === Shape.Contents) {
        element.removeAttribute(SHAPE_ATTRIBUTE);
    } else if (shape === Shape.Dots) {
        sayGoodbye(
            element,
            Farewell.Dots,
            element.animate([], { duration: ARRIVAL }),
        );
    } else {
        const { backgroundColor, opacity } = getComputedStyle(element);
        const timing = { duration: FADE_OUT, easing: 'ease-in-out' };
        if (shape === Shape.Text) {
            sayGoodbye(
                element,
                Farewell.Text,
                element.animate(
                    [
                        {
                            backgroundColor,
                            opacity,
                            webkitTextFillColor: 'transparent',
                        },
                        {},
                    ],
                    timing,
                ),
            );
        } else {
            element.removeAttribute(SHAPE_ATTRIBUTE);
            element.animate([{ opacity }, {}], timing);
        }
    }
}

export interface SkeletonPlace {
    marks?: () => Iterable<Element>;
    contents?: readonly Element[];
}

export class Skeleton {
    private static readonly running = new Set<Skeleton>();

    private static readonly changes = new MutationObserver(() =>
        Skeleton.show(),
    );

    private static readonly measures = new Map<string, Measure>();

    private static clock: CSSNumberish | null = null;

    private static silenced: readonly Element[] = [];

    private readonly seen = new Promise<void>((resolve) => {
        window.setTimeout(resolve, SHORTEST);
    });

    private readonly covered = new Map<Element, Shape>();

    private constructor(private readonly marks: () => Iterable<Element>) {}

    public static start({
        contents = [],
        marks = () => [],
    }: SkeletonPlace): Skeleton {
        const skeleton = new Skeleton(marks);
        for (const element of contents) {
            skeleton.covered.set(element, Shape.Contents);
            for (const [part, shape] of coverContents(element)) {
                skeleton.covered.set(part, shape);
            }
        }
        if (this.running.size === 0) {
            this.clock = document.timeline.currentTime;
            this.changes.observe(document.body, {
                childList: true,
                subtree: true,
            });
        }
        this.running.add(skeleton);
        this.show(true);

        return skeleton;
    }

    public static clear(): void {
        this.running.forEach((skeleton) => skeleton.reveal());
    }

    private static followWidths(): void {
        const values = new Map(
            [...this.running].flatMap((skeleton) => [
                ...namedValues(skeleton.marks()),
            ]),
        );
        for (const [name, value] of values) {
            const known = this.measures.get(name);
            if (known && isChanged(value, known)) {
                follow(value, known);
            }
        }
        for (const [name, value] of values) {
            const known = this.measures.get(name);
            if (
                known?.element !== value.element ||
                known.text !== value.element.textContent
            ) {
                this.measures.set(name, measured(value));
            }
        }
    }

    private static show(isStart = false): void {
        this.followWidths();
        const cover = new Map<Element, Shape>();
        for (const skeleton of this.running) {
            skeleton.cover().forEach((shape, element) => {
                cover.set(element, shape);
            });
        }

        const done = [
            ...document.querySelectorAll(`[${SHAPE_ATTRIBUTE}]`),
        ].filter((element) => !cover.has(element) && !farewells.has(element));
        done.forEach(leave);
        cover.forEach((shape, element) => {
            if (element.getAttribute(SHAPE_ATTRIBUTE) !== shape) {
                enter(element, shape, isStart);
            }
        });
        this.silence(cover);
        this.breatheTogether();
    }

    private static unwrap(): void {
        const kept = [...this.running].flatMap((skeleton) => [
            ...skeleton.cover().keys(),
        ]);
        for (const wrapper of document.querySelectorAll(
            `[${WRAPPER_ATTRIBUTE}]`,
        )) {
            const { parentNode } = wrapper;
            if (!kept.includes(wrapper) && !farewells.has(wrapper)) {
                wrapper.replaceWith(...wrapper.childNodes);
                parentNode?.normalize();
            }
        }
    }

    private static silence(cover: Cover): void {
        const spoken = new Set(
            [...cover].flatMap(([element, shape]) =>
                shape === Shape.Contents
                    ? [element]
                    : (element.closest(SPOKEN) ?? []),
            ),
        );
        this.silenced
            .filter((element) => !spoken.has(element))
            .forEach((element) => element.removeAttribute('aria-busy'));
        spoken.forEach((element) => element.setAttribute('aria-busy', 'true'));
        this.silenced = [...spoken];
    }

    private static breatheTogether(): void {
        for (const animation of document.getAnimations()) {
            if (
                animation instanceof CSSAnimation &&
                animation.animationName === BREATHING
            ) {
                animation.startTime = this.clock;
            }
        }
    }

    public get shown(): Promise<void> {
        return this.seen;
    }

    public async end(): Promise<void> {
        await this.seen;
        this.reveal();
    }

    private cover(): Cover {
        const cover = new Map(
            [...this.covered].filter(([element]) => element.isConnected),
        );
        for (const element of this.marks()) {
            for (const [part, shape] of markParts(element)) {
                cover.set(part, shape);
            }
        }

        return cover;
    }

    private reveal(): void {
        if (!Skeleton.running.has(this)) {
            return;
        }

        Skeleton.followWidths();
        Skeleton.running.delete(this);
        if (Skeleton.running.size === 0) {
            Skeleton.measures.clear();
            Skeleton.changes.disconnect();
        }
        Skeleton.show();
        this.freshen();
    }

    private freshen(): void {
        const parts = [...this.covered];
        this.covered.clear();
        const isReplaced = parts.some(
            ([element, shape]) =>
                shape !== Shape.Contents && !element.isConnected,
        );
        if (isReplaced && moves()) {
            parts
                .filter(([, shape]) => shape === Shape.Contents)
                .forEach(([element]) => {
                    element.animate([{ opacity: 0 }, {}], {
                        duration: FADE_OUT,
                        easing: 'ease-out',
                    });
                });
        }
        window.setTimeout(() => {
            Skeleton.unwrap();
        }, FADE_OUT + SETTLED);
    }
}

window.addEventListener('pageshow', ({ persisted }) => {
    if (persisted) {
        Skeleton.clear();
    }
});
