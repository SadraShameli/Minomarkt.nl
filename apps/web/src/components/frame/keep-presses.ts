export const PRESSES_READY = 'shop:presses-ready';
export const MISSING_PART_ID = 'missing-part';
export const TYPED_FIELD =
    'form :is(input:not([type="checkbox"], [type="radio"], [type="search"]), textarea):is(:user-valid, :user-invalid)';

interface Loss {
    isPlanned: boolean;
    readonly scripts: HTMLScriptElement[];
    times: number;
}

interface Touch {
    readonly control: Element;
    readonly expanded: string | null;
    liftedAt: number;
    readonly x: number;
    readonly y: number;
}

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

interface Typed {
    readonly isEntered: boolean;
    readonly value: string;
}

export interface PressSettings {
    readonly missingPartId: string;
    readonly readyEvent: string;
    readonly typedField: string;
}

export function keepPresses({
    missingPartId,
    readyEvent,
    typedField,
}: PressSettings): void {
    const SCRIPTED =
        'button[type="button"], form[method="post" i]:not([action]) [type="submit"], [role="button"], [data-press-waits], [role="checkbox"], [role="radio"], [role="switch"]';
    const FOLLOWERS = 'a[href], [type="submit"]';
    const OPENERS = '[aria-haspopup], [role="combobox"], [data-press-waits]';
    const COUNTING = '[data-slot="button-group"] button';
    const PRESSABLE =
        'a[href], button, input, label, select, summary, textarea';
    const TOUCHABLE = `${SCRIPTED}, ${PRESSABLE}`;
    const FIELDS = 'input, select, textarea';
    const WRITTEN =
        ':is(input:not([type="checkbox"], [type="file"], [type="radio"]), select, textarea)';
    const ENTERING = '[data-entered="opening"], [data-entered="entering"]';
    const HELD = '[data-held]';
    const STEADY = 10;
    const LATEST_CLICK = 1000;
    const EXPANDED = 'aria-expanded';
    const SITE_FILES = '/_next/';
    const STYLES = `link[rel="stylesheet"][href*="${SITE_FILES}"]`;
    const WAITING = '[aria-busy="true"]';
    const HOLDING = '[data-holds-presses]';
    const LONGEST_WAIT = 20_000;
    const LONGEST_SENDING = 30_000;
    const UNTIL_CLICK = 100;
    const LONGEST_HOLD = 1000;
    const REFUSED = 400;
    const HARMLESS = 'pointercancel';
    const ASK_AGAIN = 100;
    const PAUSES = [1000, 2000, 4000];

    const sending = new Set<EventTarget>();
    const losses = new Map<string, Loss>();
    const lostStyles = new Set<HTMLLinkElement>();
    const timesUnstyled = new Map<string, number>();
    const typed = new Map<Field, Typed>();
    let kept: Element[] = [];
    let halted: Animation[] = [];
    let touched: Touch | null = null;
    let isReady = false;
    let isMissing = false;
    let isScriptLost = false;
    let endsAt = 0;
    let nextTry = 0;
    let nextHandover = 0;
    let endOfHold = 0;

    const missingPart = (): HTMLElement | null =>
        document.querySelector<HTMLElement>(`#${missingPartId}`);

    const explain = (): void => {
        const message = missingPart();
        if (message) {
            message.hidden = false;
        }
    };

    const controlOf = (target: Element): Element | null =>
        target.closest(SCRIPTED) ??
        (kept.length > 0 ? target.closest(FOLLOWERS) : null);

    const takeKept = (): Element[] => {
        const taken = kept;
        kept = [];

        return taken;
    };

    const isAnswering = (control: Element): boolean => {
        let hasArrived = false;
        const arrive = (): void => {
            hasArrived = true;
        };
        control.addEventListener(HARMLESS, arrive, { capture: true });
        control.dispatchEvent(new PointerEvent(HARMLESS, { pointerId: -1 }));
        control.removeEventListener(HARMLESS, arrive, { capture: true });

        return hasArrived;
    };

    const isHeldBack = (control: Element): boolean =>
        control.closest(HOLDING) !== null;

    const isBeingSent = (control: Element): boolean =>
        control.closest(WAITING)?.matches(HOLDING) === false;

    const press = (control: Element): void => {
        if (control instanceof HTMLElement && control.isConnected) {
            if (control.matches(FIELDS)) {
                control.focus();
            }
            control.click();
        }
    };

    const isField = (target: EventTarget | null): target is Field =>
        (target instanceof HTMLInputElement ||
            target instanceof HTMLSelectElement ||
            target instanceof HTMLTextAreaElement) &&
        target.matches(WRITTEN);

    const handOver = (field: Field, { isEntered, value }: Typed): void => {
        if (field instanceof HTMLSelectElement) {
            field.value = value;
            field.dispatchEvent(new Event('change', { bubbles: true }));

            return;
        }
        const { selectionEnd, selectionStart } = field;
        const isWhole = field.value === value;
        const untouched =
            field instanceof HTMLInputElement
                ? HTMLInputElement.prototype
                : HTMLTextAreaElement.prototype;
        field.value = '';
        Reflect.set(untouched, 'value', value, field);
        if (selectionStart !== null && field === document.activeElement) {
            field.setSelectionRange(
                isWhole ? selectionStart : value.length,
                isWhole ? selectionEnd : value.length,
            );
        }
        field.dispatchEvent(new Event('input', { bubbles: true }));
        if (isEntered) {
            window.setTimeout(() => {
                field.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        bubbles: true,
                        cancelable: true,
                        key: 'Enter',
                    }),
                );
            }, 0);
        }
    };

    const handOverTyped = (): boolean => {
        window.clearTimeout(nextHandover);
        const before = typed.size;
        for (const [field, what] of typed) {
            if (!field.isConnected) {
                typed.delete(field);
            } else if (isAnswering(field)) {
                typed.delete(field);
                handOver(field, what);
            }
        }
        if (typed.size > 0 && performance.now() < endsAt) {
            nextHandover = window.setTimeout(handOverTyped, ASK_AGAIN);
        }

        return typed.size < before;
    };

    const keepTyped = ({ isTrusted, target }: Event, key = ''): void => {
        if (!isTrusted || !isField(target)) {
            return;
        }
        const isWaiting =
            !isReady || (performance.now() <= endsAt && !isAnswering(target));
        const isEntered = key === 'Enter' && target.form === null;
        if (isWaiting && (key === '' || isEntered)) {
            typed.set(target, { isEntered, value: target.value });
        } else if (key === '') {
            typed.delete(target);
        }
        if (isReady && typed.size > 0) {
            handOverTyped();
        }
    };

    const pressInTurn = ([control, ...rest]: readonly Element[]): void => {
        if (control) {
            press(control);
            window.setTimeout(pressInTurn, 0, rest);
        }
    };

    const answerKept = (): void => {
        window.clearTimeout(nextTry);
        if (handOverTyped()) {
            nextTry = window.setTimeout(answerKept, 0);

            return;
        }
        const isWaiting = kept.some(
            (control) =>
                control.isConnected &&
                (isHeldBack(control) || !isAnswering(control)),
        );
        if (!isWaiting) {
            const opener = kept.findLast((control) => control.matches(OPENERS));
            pressInTurn(
                takeKept().filter(
                    (control) =>
                        control === opener || !control.matches(OPENERS),
                ),
            );
        } else if (performance.now() < endsAt) {
            nextTry = window.setTimeout(answerKept, ASK_AGAIN);
        } else {
            takeKept();
            explain();
        }
    };

    const isAway = ({ x, y }: Touch, event: MouseEvent): boolean =>
        Math.hypot(event.clientX - x, event.clientY - y) > STEADY;

    const forgetTouch = (): void => {
        touched = null;
    };

    const followCapture = ({ target }: PointerEvent): void => {
        const isOwn =
            target instanceof Node && touched?.control.contains(target);
        if (!isOwn) {
            forgetTouch();
        }
    };

    const missedBy = (event: MouseEvent): Element | null => {
        const { detail, isTrusted, target, timeStamp } = event;
        if (!touched || !isTrusted || detail === 0) {
            return null;
        }
        const { control, expanded, liftedAt } = touched;
        const hasLanded = target instanceof Node && control.contains(target);
        const hasAnswered = control.getAttribute(EXPANDED) !== expanded;

        return hasLanded ||
            hasAnswered ||
            isAway(touched, event) ||
            timeStamp - liftedAt > LATEST_CLICK
            ? null
            : control;
    };

    const stop = (event: MouseEvent): void => {
        event.preventDefault();
        event.stopImmediatePropagation();
    };

    const keepFocus = (event: MouseEvent): void => {
        if (missedBy(event)) {
            stop(event);
        }
    };

    const keep = (event: MouseEvent): void => {
        const { isTrusted, target } = event;
        if (isReady && isTrusted && typed.size > 0) {
            handOverTyped();
        }
        const missed = missedBy(event);
        forgetTouch();
        if (
            !isTrusted ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            !(target instanceof Element) ||
            (!missed && missingPart()?.contains(target))
        ) {
            return;
        }
        if (missed) {
            stop(event);
            if (!missed.isConnected || isBeingSent(missed)) {
                return;
            }
        }
        const control = controlOf(missed ?? target);
        if (!control) {
            if (missed) {
                press(missed);
            }

            return;
        }
        const now = performance.now();
        const isHeld = isReady && isHeldBack(control);
        if (isHeld) {
            endsAt = Math.max(endsAt, now + LONGEST_WAIT);
        } else if (isReady && (now > endsAt || isAnswering(control))) {
            if (control.matches(OPENERS)) {
                kept = kept.filter((earlier) => !earlier.matches(OPENERS));
            }
            if (missed) {
                press(missed);
            }

            return;
        }
        stop(event);
        if (isMissing) {
            explain();

            return;
        }
        if (!control.matches(COUNTING)) {
            kept = kept.filter((earlier) => earlier !== control);
        }
        kept.push(control);
        if (isReady) {
            answerKept();
        }
    };

    const reload = (message: HTMLElement): void => {
        const warning = message.querySelector<HTMLElement>('[data-lost]');
        if (warning?.hidden && document.querySelector(typedField)) {
            warning.hidden = false;
        } else {
            window.location.reload();
        }
    };

    const answerMissingPart = ({ target }: MouseEvent): void => {
        const message = missingPart();
        if (!message || !(target instanceof Element)) {
            return;
        }
        if (target.closest('[data-reload]') && message.contains(target)) {
            reload(message);
        } else if (target.closest('[data-close]') && message.contains(target)) {
            message.hidden = true;
        }
    };

    const fail = (): void => {
        if (isReady || isMissing) {
            return;
        }
        isMissing = true;
        const lost = takeKept();
        const followed = lost.filter(
            (control) =>
                control.matches(FOLLOWERS) && !control.matches(SCRIPTED),
        );
        if (lost.length > followed.length) {
            explain();
        }
        const last = followed.at(-1);
        if (last) {
            press(last);
        }
    };

    const explainShape = (): void => {
        if (isScriptLost && document.querySelector(WAITING)) {
            explain();
        }
    };

    const addressOf = (script: HTMLScriptElement): string =>
        script.getAttribute('src') ?? script.src;

    const fetchAgain = (src: string, nonce: string): void => {
        const isThere = [...document.scripts].some(
            (script) => addressOf(script) === src,
        );
        if (isThere) {
            return;
        }
        const script = document.createElement('script');
        script.async = true;
        script.nonce = nonce;
        script.src = src;
        document.head.append(script);
    };

    const willComeAgain = (script: HTMLScriptElement): boolean => {
        const src = addressOf(script);
        const loss = losses.get(src) ?? {
            isPlanned: false,
            scripts: [],
            times: 0,
        };
        losses.set(src, loss);
        script.remove();
        const pause = PAUSES[loss.times];
        if (loss.isPlanned || pause !== undefined) {
            loss.scripts.push(script);
        }
        if (loss.isPlanned) {
            return true;
        }
        if (pause !== undefined) {
            loss.isPlanned = true;
            loss.times += 1;
            window.setTimeout(() => {
                loss.isPlanned = false;
                fetchAgain(src, script.nonce);
            }, pause);

            return true;
        }
        for (const hidden of loss.scripts.splice(0)) {
            hidden.dispatchEvent(new Event('error'));
        }
        if (!isReady) {
            isScriptLost = true;
            fail();
            explainShape();
        }

        return false;
    };

    const early = [
        ...document.querySelectorAll<HTMLScriptElement>(
            `script[src*="${SITE_FILES}"]:not([nomodule])`,
        ),
    ];
    const earlyAddresses = new Set(early.map(addressOf));

    const entriesOf = ({ src }: HTMLScriptElement): PerformanceEntryList =>
        performance.getEntriesByName(src, 'resource');

    const isFailure = (entry: PerformanceEntry): boolean =>
        'responseStatus' in entry &&
        typeof entry.responseStatus === 'number' &&
        (entry.responseStatus === 0 || entry.responseStatus >= REFUSED);

    const hasNothingArrived = (script: HTMLScriptElement): boolean =>
        entriesOf(script).every(isFailure);

    const hasFailed = (script: HTMLScriptElement): boolean =>
        entriesOf(script).length > 0 && hasNothingArrived(script);

    const lookBack = (isLost: (script: HTMLScriptElement) => boolean): void => {
        for (const script of early) {
            if (script.isConnected && isLost(script)) {
                willComeAgain(script);
            }
        }
    };

    const fetchStyleAgain = (link: HTMLLinkElement): void => {
        const times = timesUnstyled.get(link.href) ?? 0;
        const pause = PAUSES[times];
        if (pause === undefined || lostStyles.has(link)) {
            return;
        }
        lostStyles.add(link);
        timesUnstyled.set(link.href, times + 1);
        window.setTimeout(() => {
            link.replaceWith(link.cloneNode());
        }, pause);
    };

    const hasRules = ({ sheet }: HTMLLinkElement): boolean => {
        try {
            return sheet !== null && sheet.cssRules.length > 0;
        } catch {
            return false;
        }
    };

    const lookBackAtStyles = (): void => {
        for (const link of document.querySelectorAll<HTMLLinkElement>(STYLES)) {
            if (!hasRules(link)) {
                fetchStyleAgain(link);
            }
        }
    };

    const answerLoss = (event: ErrorEvent): void => {
        const { target } = event;
        if (target instanceof HTMLLinkElement && target.matches(STYLES)) {
            fetchStyleAgain(target);
        }
        if (
            target instanceof HTMLScriptElement &&
            target.src.includes(SITE_FILES) &&
            (!isReady || earlyAddresses.has(addressOf(target))) &&
            willComeAgain(target)
        ) {
            event.stopImmediatePropagation();
        }
    };

    const start = (): void => {
        isReady = true;
        isMissing = false;
        endsAt = performance.now() + LONGEST_WAIT;
        const message = missingPart();
        if (message) {
            message.hidden = true;
        }
        answerKept();
    };

    const sendOnce = (event: SubmitEvent): void => {
        const { target: form } = event;
        if (isReady || event.defaultPrevented || !form) {
            return;
        }
        if (sending.has(form)) {
            event.preventDefault();

            return;
        }
        sending.add(form);
        window.setTimeout(() => sending.delete(form), LONGEST_SENDING);
    };

    const isSliding = ({ effect, playState }: Animation): boolean =>
        playState === 'running' && effect?.getTiming().iterations !== Infinity;

    const isOnTheWay = (part: Element | null): boolean =>
        part !== null &&
        (part.getAnimations().some(isSliding) ||
            isOnTheWay(part.parentElement));

    const moveOn = (): void => {
        window.clearTimeout(endOfHold);
        const paused = halted.filter(({ playState }) => playState === 'paused');
        for (const animation of paused) {
            animation.play();
        }
        halted = [];
    };

    const touch = (event: PointerEvent): void => {
        const { altKey, button, clientX, clientY, isPrimary, target } = event;
        const isPlain =
            isPrimary &&
            button === 0 &&
            !altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.shiftKey;
        touched = null;
        if (!isPlain || !(target instanceof Element)) {
            return;
        }
        const control = target.closest(TOUCHABLE);
        touched = control && {
            control,
            expanded: control.getAttribute(EXPANDED),
            liftedAt: Infinity,
            x: clientX,
            y: clientY,
        };
        let part = target.closest<HTMLElement>(ENTERING);
        while (part) {
            part.dataset.held = '';
            part = part.parentElement?.closest<HTMLElement>(ENTERING) ?? null;
        }
    };

    const followTouch = (event: PointerEvent): void => {
        if (touched && isAway(touched, event)) {
            forgetTouch();
        }
    };

    const lift = ({ timeStamp }: PointerEvent): void => {
        if (touched) {
            touched.liftedAt = timeStamp;
        }
    };

    const showEntrances = (): void => {
        for (const part of document.querySelectorAll<HTMLElement>(HELD)) {
            delete part.dataset.held;
        }
    };

    const standStill = ({ isPrimary, target }: PointerEvent): void => {
        if (!isPrimary || !(target instanceof Element)) {
            return;
        }
        moveOn();
        if (!isOnTheWay(target.closest(PRESSABLE))) {
            return;
        }
        halted = document
            .getAnimations()
            .filter(
                (animation) =>
                    !(animation instanceof CSSTransition) &&
                    isSliding(animation),
            );
        for (const animation of halted) {
            animation.pause();
        }
        endOfHold = window.setTimeout(moveOn, LONGEST_HOLD);
    };

    document.addEventListener(readyEvent, start);
    document.addEventListener(readyEvent, explainShape);
    window.addEventListener('pointerdown', touch, { capture: true });
    window.addEventListener('pointermove', followTouch, {
        capture: true,
        passive: true,
    });
    window.addEventListener('pointerup', lift, { capture: true });
    window.addEventListener('mousedown', keepFocus, { capture: true });
    window.addEventListener('gotpointercapture', followCapture);
    for (const end of ['contextmenu', 'pointercancel']) {
        window.addEventListener(end, forgetTouch);
    }
    window.addEventListener('click', keep, { capture: true });
    window.addEventListener('click', answerMissingPart);
    window.addEventListener('submit', sendOnce);
    window.addEventListener('pointerdown', standStill, { capture: true });
    window.addEventListener('pointercancel', moveOn);
    window.addEventListener('keydown', showEntrances, { capture: true });
    window.addEventListener('keydown', (event) => keepTyped(event, event.key), {
        capture: true,
    });
    window.addEventListener('input', (event) => keepTyped(event), {
        capture: true,
    });
    window.addEventListener(
        'pointerup',
        () => {
            window.setTimeout(moveOn, UNTIL_CLICK);
        },
        { capture: true },
    );
    window.addEventListener('pageshow', ({ persisted }) => {
        if (persisted) {
            sending.clear();
        }
    });
    window.addEventListener('error', answerLoss, { capture: true });
    window.addEventListener('DOMContentLoaded', explainShape);
    window.addEventListener('load', () => {
        lookBack(hasNothingArrived);
        lookBackAtStyles();
    });
    lookBack(hasFailed);
    window.setTimeout(fail, LONGEST_WAIT);
}
