import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    keepPresses,
    MISSING_PART_ID,
    PRESSES_READY,
    TYPED_FIELD,
} from '~/components/frame/keep-presses';

const LONGEST_WAIT = 20_000;
const LONGEST_SENDING = 30_000;
const PAUSES = [1000, 2000, 4000];

const SCRIPT = '/_next/static/chunks/page.js';
const START = {
    missingPartId: MISSING_PART_ID,
    readyEvent: PRESSES_READY,
    typedField: TYPED_FIELD,
};

let listeners = new AbortController();
let fetched: (null | string)[] = [];
const done = vi.fn<(id: string) => void>();

function part(markup: string): HTMLElement {
    document.body.insertAdjacentHTML('beforeend', markup);
    const element = document.body.lastElementChild;
    if (!(element instanceof HTMLElement)) {
        throw new Error('No part was made');
    }
    element.addEventListener('click', () => done(element.id));

    return element;
}

function press(element: Element, keys: MouseEventInit = {}): MouseEvent {
    const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        ...keys,
    });
    Object.defineProperty(event, 'isTrusted', { value: true });
    element.dispatchEvent(event);

    return event;
}

function addScript(src: string): HTMLScriptElement {
    const script = document.createElement('script');
    script.type = 'text/plain';
    script.src = src;
    document.body.append(script);

    return script;
}

function submit(form: Element): SubmitEvent {
    const event = new SubmitEvent('submit', {
        bubbles: true,
        cancelable: true,
    });
    form.dispatchEvent(event);

    return event;
}

function makeReady(): void {
    document.dispatchEvent(new Event(PRESSES_READY));
    vi.advanceTimersByTime(10);
}

beforeEach(() => {
    vi.useFakeTimers();
    listeners = new AbortController();
    const targets: readonly EventTarget[] = [window, document];
    for (const target of targets) {
        const listen = target.addEventListener.bind(target);
        vi.spyOn(target, 'addEventListener').mockImplementation(
            (type: string, listener: unknown, options?: unknown) => {
                if (typeof listener === 'function') {
                    listen(type, listener as EventListener, {
                        ...(typeof options === 'object' && options),
                        signal: listeners.signal,
                    });
                }
            },
        );
    }
    document.body.innerHTML = `<div hidden id="${MISSING_PART_ID}"><p data-lost hidden>Weg</p><button data-reload type="button">Vernieuwen</button><button data-close type="button">Sluiten</button></div>`;
    fetched = [];
    vi.spyOn(document.head, 'append').mockImplementation((...nodes) => {
        for (const node of nodes) {
            if (node instanceof HTMLScriptElement) {
                fetched.push(node.getAttribute('src'));
            }
        }
    });
    keepPresses(START);
});

afterEach(() => {
    listeners.abort();
    vi.clearAllTimers();
    vi.restoreAllMocks();
    vi.useRealTimers();
    done.mockReset();
});

it('does one press once, however often it was pressed', () => {
    const button = part('<button id="dish" type="button">Bestellen</button>');
    press(button);
    press(button);
    expect(done).not.toHaveBeenCalled();
    makeReady();
    expect(done).toHaveBeenCalledExactlyOnceWith('dish');
});

it('holds a press on a link that opens a panel once scripts run', () => {
    const link = part('<a data-press-waits href="#menu" id="menu">Menu</a>');
    expect(press(link).defaultPrevented).toBe(true);
    expect(done).not.toHaveBeenCalled();
    makeReady();
    expect(done).toHaveBeenCalledExactlyOnceWith('menu');
});

it('counts every press on a counting button', () => {
    const group = part(
        '<div data-slot="button-group"><button type="button">+</button></div>',
    );
    const more = group.querySelector('button');
    if (!more) {
        throw new Error('No button was made');
    }
    press(more);
    press(more);
    press(more);
    makeReady();
    expect(done).toHaveBeenCalledTimes(3);
});

it('leaves a press with a key held down alone', () => {
    part('<button type="button">Bestellen</button>');
    const link = part('<a href="#cart" id="cart">Winkelmandje</a>');
    press(document.querySelectorAll('button')[2] ?? link);
    done.mockReset();
    const event = press(link, { metaKey: true });
    expect(event.defaultPrevented).toBe(false);
    expect(done).toHaveBeenCalledExactlyOnceWith('cart');
});

it('follows a link after the press that came before it', () => {
    const dish = part('<button id="dish" type="button">Bestellen</button>');
    const link = part('<a href="#cart" id="cart">Winkelmandje</a>');
    press(dish);
    expect(press(link).defaultPrevented).toBe(true);
    makeReady();
    expect(done.mock.calls.flat()).toEqual(['dish', 'cart']);
});

it('opens only the last of two windows', () => {
    const first = part('<a data-press-waits href="#one" id="one">Een</a>');
    const last = part('<a data-press-waits href="#two" id="two">Twee</a>');
    press(first);
    press(last);
    makeReady();
    expect(done).toHaveBeenCalledExactlyOnceWith('two');
});

it('gives the press on a replaced link to the link in its place', () => {
    const still = part('<a data-press-waits href="#one" id="still">Een</a>');
    press(still);
    still.remove();
    part('<a data-press-waits href="#two" id="other">Twee</a>');
    part('<a data-press-waits href="#one" id="loaded">Een</a>');
    makeReady();
    expect(done).toHaveBeenCalledExactlyOnceWith('loaded');
});

it('sends a form once in 30 seconds', () => {
    const form = part('<form action="/zoeken/" method="get"></form>');
    expect(submit(form).defaultPrevented).toBe(false);
    expect(submit(form).defaultPrevented).toBe(true);
    vi.advanceTimersByTime(LONGEST_SENDING);
    expect(submit(form).defaultPrevented).toBe(false);
});

it('says after 20 seconds without scripts that a part is missing', () => {
    const message = document.querySelector<HTMLElement>(`#${MISSING_PART_ID}`);
    press(part('<button type="button">Bestellen</button>'));
    vi.advanceTimersByTime(LONGEST_WAIT - 1);
    expect(message?.hidden).toBe(true);
    vi.advanceTimersByTime(1);
    expect(message?.hidden).toBe(false);
});

describe('a page that moves under a press', () => {
    const spot = { clientX: 40, clientY: 200, detail: 1 };

    function point(
        type: string,
        element: Element,
        change: PointerEventInit = {},
    ): void {
        element.dispatchEvent(
            new PointerEvent(type, {
                bubbles: true,
                isPrimary: true,
                ...spot,
                ...change,
            }),
        );
    }

    function touch(element: Element, change?: PointerEventInit): void {
        point('pointerdown', element, change);
    }

    function twoLinks(): readonly [HTMLElement, HTMLElement] {
        return [
            part('<a href="#one" id="one">Een</a>'),
            part('<a href="#two" id="two">Twee</a>'),
        ];
    }

    it('gives the press to what the finger touched', () => {
        const [one, two] = twoLinks();
        makeReady();
        touch(one);
        expect(press(two, spot).defaultPrevented).toBe(true);
        expect(done).toHaveBeenCalledExactlyOnceWith('one');
    });

    it('does the same when the press lands between two parts', () => {
        const [one] = twoLinks();
        makeReady();
        touch(one);
        press(document.body, spot);
        expect(done).toHaveBeenCalledExactlyOnceWith('one');
    });

    it('holds that press too until scripts run', () => {
        const dish = part('<button id="dish" type="button">Bestellen</button>');
        touch(dish);
        press(document.body, spot);
        expect(done).not.toHaveBeenCalled();
        makeReady();
        expect(done).toHaveBeenCalledExactlyOnceWith('dish');
    });

    it('presses nothing else when the touched part is gone', () => {
        const [one, two] = twoLinks();
        makeReady();
        touch(one);
        one.remove();
        expect(press(two, spot).defaultPrevented).toBe(true);
        expect(done).not.toHaveBeenCalled();
    });

    it('presses the link that came in the place of the touched one', () => {
        const still = part(
            '<a data-press-waits href="#one" id="still">Een</a>',
        );
        makeReady();
        touch(still);
        still.remove();
        part('<a data-press-waits href="#one" id="loaded">Een</a>');
        press(document.body, spot);
        expect(done).toHaveBeenCalledExactlyOnceWith('loaded');
    });

    it('presses nothing in a form that is being sent', () => {
        const form = part(
            '<form id="form"><button id="pay" type="button">Betalen</button></form>',
        );
        const pay = form.querySelector('button') ?? form;
        makeReady();
        touch(pay);
        form.setAttribute('aria-busy', 'true');
        press(document.body, spot);
        expect(done).not.toHaveBeenCalled();
    });

    it('counts a touch after the cart is read again', () => {
        const cart = part(
            '<div id="cart"><button id="more" type="button">+</button></div>',
        );
        const more = cart.querySelector('button') ?? cart;
        makeReady();
        touch(more);
        cart.setAttribute('aria-busy', 'true');
        cart.dataset.holdsPresses = '';
        press(document.body, spot);
        vi.advanceTimersByTime(500);
        expect(done).not.toHaveBeenCalled();
        cart.removeAttribute('aria-busy');
        delete cart.dataset.holdsPresses;
        vi.advanceTimersByTime(500);
        expect(done).toHaveBeenCalledOnce();
    });

    it('counts every press on a cart that is read again, also much later', () => {
        const cart = part(
            '<div data-slot="button-group" id="cart"><button id="more" type="button">+</button></div>',
        );
        const more = cart.querySelector('button') ?? cart;
        makeReady();
        vi.advanceTimersByTime(2 * LONGEST_WAIT);
        cart.dataset.holdsPresses = '';
        expect(press(more).defaultPrevented).toBe(true);
        press(more);
        expect(done).not.toHaveBeenCalled();
        delete cart.dataset.holdsPresses;
        vi.advanceTimersByTime(500);
        expect(done).toHaveBeenCalledTimes(2);
    });

    it('leaves a press alone that somebody slid away on purpose', () => {
        const [one, two] = twoLinks();
        makeReady();
        touch(one);
        const event = press(two, { ...spot, clientY: spot.clientY + 40 });
        expect(event.defaultPrevented).toBe(false);
        expect(done).toHaveBeenCalledExactlyOnceWith('two');
    });

    it('leaves a part alone that opened something itself', () => {
        const button = part(
            '<button aria-expanded="false" id="time" type="button">Tijd</button>',
        );
        makeReady();
        touch(button);
        button.setAttribute('aria-expanded', 'true');
        expect(press(document.body, spot).defaultPrevented).toBe(false);
        expect(done).not.toHaveBeenCalled();
    });

    it('keeps a finger that the browser binds to the touched part itself', () => {
        const [one, two] = twoLinks();
        makeReady();
        touch(one);
        point('gotpointercapture', one);
        expect(press(two, spot).defaultPrevented).toBe(true);
        expect(done).toHaveBeenCalledExactlyOnceWith('one');
    });

    it('leaves the rest to a row that took the finger over', () => {
        const row = part('<div id="row"></div>');
        const [one, two] = twoLinks();
        row.append(one);
        makeReady();
        touch(one);
        point('gotpointercapture', row);
        press(two, spot);
        expect(done).toHaveBeenCalledExactlyOnceWith('two');
    });

    it.each(['contextmenu', 'pointercancel'])(
        'leaves the rest to who took the press over: %s',
        (type) => {
            const [one, two] = twoLinks();
            makeReady();
            touch(one);
            point(type, one);
            press(two, spot);
            expect(done).toHaveBeenCalledExactlyOnceWith('two');
        },
    );

    it('is no press after a swipe that comes back', () => {
        const [one, two] = twoLinks();
        makeReady();
        touch(one);
        point('pointermove', one, { clientX: spot.clientX + 60 });
        point('pointermove', one);
        press(two, spot);
        expect(done).toHaveBeenCalledExactlyOnceWith('two');
    });

    it.each([
        ['a second finger', { isPrimary: false }],
        ['the middle button', { button: 1 }],
        ['a key held down', { ctrlKey: true }],
    ])('leaves %s alone', (_name, change) => {
        const [one, two] = twoLinks();
        makeReady();
        touch(one);
        touch(one, change);
        press(two, spot);
        expect(done).toHaveBeenCalledExactlyOnceWith('two');
    });

    it('presses a label once, with its field', () => {
        const label = part(
            '<label id="label">Ja <input id="yes" type="checkbox"></label>',
        );
        const field = label.querySelector('input');
        makeReady();
        touch(label);
        press(document.body, spot);
        expect(field?.checked).toBe(true);
    });

    it('counts a touch for one press', () => {
        const [one, two] = twoLinks();
        makeReady();
        touch(one);
        press(one, spot);
        press(two, spot);
        expect(done.mock.calls.flat()).toEqual(['one', 'two']);
    });

    it('lets a part move on when the release never comes', () => {
        const button = part('<button type="button">Kies</button>');
        const movement = {
            effect: { getTiming: () => ({ iterations: 1 }) },
            pause: vi.fn(() => {
                movement.playState = 'paused';
            }),
            play: vi.fn(),
            playState: 'running',
        };
        const all = [movement] as unknown as Animation[];
        button.getAnimations = () => all;
        document.getAnimations = () => all;
        vi.stubGlobal('CSSTransition', Map);
        touch(button);
        expect(movement.pause).toHaveBeenCalledOnce();
        vi.advanceTimersByTime(999);
        expect(movement.play).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(movement.play).toHaveBeenCalledOnce();
        vi.unstubAllGlobals();
    });
});

describe('what was typed before the page works', () => {
    const heard = vi.fn<(what: string) => void>();

    function field(markup: string): HTMLInputElement | HTMLSelectElement {
        const element = part(markup);
        if (
            !(element instanceof HTMLInputElement) &&
            !(element instanceof HTMLSelectElement)
        ) {
            throw new Error('No field was made');
        }
        return element;
    }

    function use(
        element: HTMLInputElement | HTMLSelectElement,
        event: Event,
        value = element.value,
    ): void {
        element.value = value;
        Object.defineProperty(event, 'isTrusted', { value: true });
        element.dispatchEvent(event);
    }

    function listen(element: HTMLInputElement | HTMLSelectElement): void {
        for (const type of ['change', 'input']) {
            element.addEventListener(type, () => heard(element.value));
        }
        element.addEventListener('keydown', () => heard('Enter'));
    }

    beforeEach(() => {
        heard.mockReset();
    });

    it('is told to the page as soon as it works', () => {
        const code = field('<input type="text">');
        use(code, new Event('input', { bubbles: true }), 'WELKOM');
        listen(code);
        makeReady();
        expect(heard).toHaveBeenCalledExactlyOnceWith('WELKOM');
        expect(code.value).toBe('WELKOM');
    });

    it('is told before the button beside it is pressed', () => {
        const code = field('<input type="text">');
        const apply = part(
            '<button id="apply" type="button">Toepassen</button>',
        );
        use(code, new Event('input', { bubbles: true }), 'WELKOM');
        press(apply);
        listen(code);
        done.mockImplementation(heard);
        makeReady();
        expect(heard.mock.calls.flat()).toEqual(['WELKOM', 'apply']);
    });

    it('goes on at the end when the page had emptied the field', () => {
        const code = field('<input type="text">');
        if (!(code instanceof HTMLInputElement)) {
            throw new Error('No text was made');
        }
        use(code, new Event('input', { bubbles: true }), 'VE');
        code.focus();
        code.value = '';
        makeReady();
        expect(code.value).toBe('VE');
        expect(code.selectionStart).toBe(2);
    });

    it('is confirmed when Enter was used', () => {
        const amount = field('<input type="number" value="1">');
        use(amount, new Event('input', { bubbles: true }), '20');
        use(
            amount,
            new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }),
        );
        listen(amount);
        makeReady();
        expect(heard.mock.calls.flat()).toEqual(['20', 'Enter']);
    });

    it('holds a choice that the page put back', () => {
        const time = field(
            '<select><option value="16:00">16</option><option value="17:00">17</option></select>',
        );
        use(time, new Event('input', { bubbles: true }), '17:00');
        time.value = '16:00';
        listen(time);
        makeReady();
        expect(heard).toHaveBeenCalledExactlyOnceWith('17:00');
    });

    describe('when the page starts to work under the fingers', () => {
        let isAwake = false;

        beforeEach(() => {
            isAwake = false;
            document.addEventListener(
                'pointercancel',
                (event) => {
                    if (!isAwake) {
                        event.stopPropagation();
                    }
                },
                { capture: true },
            );
        });

        it('keeps the letters that came after it', () => {
            const code = field('<input type="text">');
            listen(code);
            makeReady();
            use(code, new Event('input', { bubbles: true }), 'WEL');
            isAwake = true;
            use(code, new Event('input', { bubbles: true }), 'WELK');
            vi.advanceTimersByTime(1000);
            expect(code.value).toBe('WELK');
            expect(heard.mock.calls.flat().at(-1)).toBe('WELK');
        });

        it.each([
            [
                'the next key',
                () => new KeyboardEvent('keydown', { bubbles: true, key: 'k' }),
            ],
            [
                'a press',
                () =>
                    new MouseEvent('click', {
                        bubbles: true,
                        cancelable: true,
                    }),
            ],
        ])('is told before %s', (_name, makeEvent) => {
            const code = field('<input type="text">');
            makeReady();
            use(code, new Event('input', { bubbles: true }), 'WEL');
            code.addEventListener('input', () => heard(code.value));
            code.addEventListener('keydown', () => heard('event'));
            code.addEventListener('click', () => heard('event'));
            isAwake = true;
            use(code, makeEvent());
            expect(heard.mock.calls.flat()).toEqual(['WEL', 'event']);
        });
    });

    it('is left alone once the page works', () => {
        const code = field('<input type="text">');
        makeReady();
        use(code, new Event('input', { bubbles: true }), 'WELKOM');
        listen(code);
        vi.advanceTimersByTime(1000);
        expect(heard).not.toHaveBeenCalled();
    });
});

describe('on a part that gets its code later than the page', () => {
    let answers = (_: EventTarget | null): boolean => false;
    const asked = vi.fn<(pointer: number) => void>();

    beforeEach(() => {
        answers = () => false;
        asked.mockReset();
        document.addEventListener(
            'pointercancel',
            (event) => {
                asked(event.pointerId);
                if (!answers(event.target)) {
                    event.stopPropagation();
                }
            },
            { capture: true },
        );
    });

    it('a press waits for that part', () => {
        press(part('<button id="dish" type="button">Bestellen</button>'));
        makeReady();
        vi.advanceTimersByTime(2000);
        expect(done).not.toHaveBeenCalled();
        answers = () => true;
        vi.advanceTimersByTime(100);
        expect(done).toHaveBeenCalledExactlyOnceWith('dish');
    });

    it('asks for it every 100 ms, as no pointer that exists', () => {
        press(part('<button id="dish" type="button">Bestellen</button>'));
        document.dispatchEvent(new Event(PRESSES_READY));
        expect(asked).toHaveBeenCalledExactlyOnceWith(-1);
        vi.advanceTimersByTime(99);
        expect(asked).toHaveBeenCalledOnce();
        vi.advanceTimersByTime(1);
        expect(asked).toHaveBeenCalledTimes(2);
    });

    it('a press waits too when the page is ready already', () => {
        const dish = part('<button id="dish" type="button">Bestellen</button>');
        makeReady();
        expect(press(dish).defaultPrevented).toBe(true);
        expect(done).not.toHaveBeenCalled();
        answers = () => true;
        vi.advanceTimersByTime(100);
        expect(done).toHaveBeenCalledExactlyOnceWith('dish');
        expect(press(dish).defaultPrevented).toBe(false);
        expect(done).toHaveBeenCalledTimes(2);
    });

    it('opens nothing over what somebody opened meanwhile', () => {
        const late = part(
            '<button aria-haspopup="dialog" id="late" type="button">Bestellen</button>',
        );
        const heart = part('<button id="heart" type="button">Bewaren</button>');
        const menu = part(
            '<button aria-haspopup="dialog" id="menu" type="button">Menu</button>',
        );
        answers = (target) => target === menu;
        makeReady();
        press(late);
        press(heart);
        press(menu);
        answers = () => true;
        vi.advanceTimersByTime(100);
        expect(done.mock.calls.flat()).toEqual(['menu', 'heart']);
    });

    it('a press says after 20 seconds that the part is missing', () => {
        const message = document.querySelector<HTMLElement>(
            `#${MISSING_PART_ID}`,
        );
        press(part('<button id="dish" type="button">Bestellen</button>'));
        makeReady();
        expect(message?.hidden).toBe(true);
        vi.advanceTimersByTime(LONGEST_WAIT + 100);
        expect(message?.hidden).toBe(false);
        expect(done).not.toHaveBeenCalled();
    });
});

describe('a file that got lost on its way', () => {
    function lose(tellLoader = vi.fn()): HTMLScriptElement {
        const script = addScript(SCRIPT);
        script.addEventListener('error', tellLoader);
        script.dispatchEvent(new Event('error'));

        return script;
    }

    it('is asked for again with patience, under the address of the page', () => {
        const script = lose();
        expect(script.isConnected).toBe(false);
        vi.advanceTimersByTime(999);
        expect(fetched).toEqual([]);
        vi.advanceTimersByTime(1);
        expect(fetched).toEqual([SCRIPT]);
    });

    it('is asked for once, however often it was missed meanwhile', () => {
        lose();
        lose();
        vi.advanceTimersByTime(10_000);
        expect(fetched).toEqual([SCRIPT]);
    });

    it('is told to the loader and to the visitor after the last try', () => {
        const message = document.querySelector<HTMLElement>(
            `#${MISSING_PART_ID}`,
        );
        const tellLoader = vi.fn();
        press(part('<button type="button">Bestellen</button>'));
        for (const pause of PAUSES) {
            lose(tellLoader);
            vi.advanceTimersByTime(pause);
        }
        expect(tellLoader).not.toHaveBeenCalled();
        expect(message?.hidden).toBe(true);
        lose(tellLoader);
        expect(tellLoader).toHaveBeenCalledTimes(PAUSES.length + 1);
        expect(fetched).toHaveLength(PAUSES.length);
        expect(message?.hidden).toBe(false);
        makeReady();
        expect(message?.hidden).toBe(true);
    });

    it('is left to the part itself once the page is ready', () => {
        const tellLoader = vi.fn();
        makeReady();
        lose(tellLoader);
        vi.advanceTimersByTime(10_000);
        expect(tellLoader).toHaveBeenCalledOnce();
        expect(fetched).toEqual([]);
    });

    it('comes again in its own place when it is a style', () => {
        const link = document.createElement('link');
        link.href = '/_next/static/chunks/page.css';
        document.body.append(link, document.createElement('hr'));
        link.rel = 'stylesheet';
        link.dispatchEvent(new Event('error'));
        window.dispatchEvent(new Event('load'));
        vi.advanceTimersByTime(999);
        expect(link.isConnected).toBe(true);
        vi.advanceTimersByTime(1);
        expect(link.isConnected).toBe(false);
        const styles = document.querySelectorAll('link[rel="stylesheet"]');
        expect(styles).toHaveLength(1);
        expect(styles[0]?.nextElementSibling?.tagName).toBe('HR');
    });

    it('is found when it failed before anybody listened', () => {
        const states: Record<string, object[]> = {
            '/_next/cached.js': [{ responseStatus: 200 }],
            '/_next/failed.js': [{ responseStatus: 0 }],
            '/_next/later.js': [{ responseStatus: 0 }, { responseStatus: 200 }],
            '/_next/replaced.js': [{ responseStatus: 502 }],
            '/_next/safari-cached.js': [{}],
            '/_next/safari-failed.js': [],
        };
        for (const src of Object.keys(states)) {
            addScript(src);
        }
        const old = addScript('/_next/old-browsers.js');
        old.noModule = true;
        vi.spyOn(performance, 'getEntriesByName').mockImplementation(
            (name) =>
                (states[new URL(name).pathname] ?? []) as PerformanceEntry[],
        );
        keepPresses(START);
        vi.advanceTimersByTime(1000);
        const atOnce = ['/_next/failed.js', '/_next/replaced.js'];
        expect(fetched).toEqual(atOnce);
        window.dispatchEvent(new Event('load'));
        vi.advanceTimersByTime(1000);
        expect(fetched).toEqual([...atOnce, '/_next/safari-failed.js']);
    });
});

it('says it at the first press when nobody pressed before', () => {
    const message = document.querySelector<HTMLElement>(`#${MISSING_PART_ID}`);
    vi.advanceTimersByTime(LONGEST_WAIT);
    expect(message?.hidden).toBe(true);
    press(part('<button type="button">Bestellen</button>'));
    expect(message?.hidden).toBe(false);
});

it.each([
    ['at once when nothing is typed', null, 1],
    ['only at the second press when a form is filled in', document.body, 0],
])('reloads %s', (_name, typed, reloads) => {
    const reload = vi
        .spyOn(window.location, 'reload')
        .mockImplementation(() => undefined);
    const find = (selector: string): Element | null =>
        document.documentElement.querySelector(selector);
    vi.spyOn(document, 'querySelector').mockImplementation(
        (selector: string) =>
            selector === TYPED_FIELD ? typed : find(selector),
    );
    const again = find('[data-reload]') ?? document.body;
    press(again);
    expect(reload).toHaveBeenCalledTimes(reloads);
    expect(find('[data-lost]')?.hasAttribute('hidden')).toBe(reloads === 1);
    if (reloads === 0) {
        press(again);
        expect(reload).toHaveBeenCalledOnce();
    }
});
