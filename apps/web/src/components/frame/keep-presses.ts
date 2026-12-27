export const PRESSES_READY = 'shop:presses-ready';
export const MISSING_PART_ID = 'missing-part';
export const TYPED_FIELD =
    'form :is(input:not([type="checkbox"], [type="radio"], [type="search"]), textarea):is(:user-valid, :user-invalid)';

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
    const SITE_SCRIPTS = '/_next/';
    const WAITING = '[aria-busy="true"]';
    const LONGEST_WAIT = 20_000;
    const LONGEST_SENDING = 30_000;
    const UNTIL_CLICK = 100;
    const REFUSED = 400;
    const HARMLESS = 'pointercancel';
    const ASK_AGAIN = 50;

    const sending = new Set<EventTarget>();
    const fetchedAgain = new Set<string>();
    let kept: Element[] = [];
    let halted: Animation[] = [];
    let isReady = false;
    let isMissing = false;
    let isScriptLost = false;
    let endsAt = 0;
    let nextTry = 0;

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
        control.dispatchEvent(new PointerEvent(HARMLESS));
        control.removeEventListener(HARMLESS, arrive, { capture: true });

        return hasArrived;
    };

    const press = (control: Element): void => {
        if (control instanceof HTMLElement && control.isConnected) {
            control.click();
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
        const isWaiting = kept.some(
            (control) => control.isConnected && !isAnswering(control),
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

    const keep = (event: MouseEvent): void => {
        const { target } = event;
        if (
            !event.isTrusted ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            !(target instanceof Element) ||
            missingPart()?.contains(target)
        ) {
            return;
        }
        const control = controlOf(target);
        if (!control) {
            return;
        }
        if (isReady && (performance.now() > endsAt || isAnswering(control))) {
            if (control.matches(OPENERS)) {
                kept = kept.filter((earlier) => !earlier.matches(OPENERS));
            }

            return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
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

    const loseScript = (lost: HTMLScriptElement): void => {
        const src = lost.getAttribute('src') ?? lost.src;
        lost.remove();
        if (!fetchedAgain.has(src)) {
            fetchedAgain.add(src);
            const script = document.createElement('script');
            script.async = true;
            script.nonce = lost.nonce;
            script.src = src;
            document.head.append(script);
        } else if (!isReady) {
            isScriptLost = true;
            fail();
            explainShape();
        }
    };

    const early = document.querySelectorAll<HTMLScriptElement>(
        `script[src*="${SITE_SCRIPTS}"]:not([nomodule])`,
    );

    const entriesOf = ({ src }: HTMLScriptElement): PerformanceEntryList =>
        performance.getEntriesByName(src, 'resource');

    const hasFailed = (script: HTMLScriptElement): boolean =>
        entriesOf(script).some(
            (entry) =>
                'responseStatus' in entry &&
                typeof entry.responseStatus === 'number' &&
                (entry.responseStatus === 0 || entry.responseStatus >= REFUSED),
        );

    const hasNeverCome = (script: HTMLScriptElement): boolean =>
        entriesOf(script).length === 0;

    const lookBack = (isLost: (script: HTMLScriptElement) => boolean): void => {
        for (const script of early) {
            if (script.isConnected && isLost(script)) {
                loseScript(script);
            }
        }
    };

    const start = (): void => {
        isReady = true;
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
        const paused = halted.filter(({ playState }) => playState === 'paused');
        for (const animation of paused) {
            animation.play();
        }
        halted = [];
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
    };

    document.addEventListener(readyEvent, start);
    document.addEventListener(readyEvent, explainShape);
    window.addEventListener('click', keep, { capture: true });
    window.addEventListener('click', answerMissingPart);
    window.addEventListener('submit', sendOnce);
    window.addEventListener('pointerdown', standStill, { capture: true });
    window.addEventListener('pointercancel', moveOn);
    window.addEventListener('pointerup', () => {
        window.setTimeout(moveOn, UNTIL_CLICK);
    });
    window.addEventListener('pageshow', ({ persisted }) => {
        if (persisted) {
            sending.clear();
        }
    });
    window.addEventListener(
        'error',
        ({ target }) => {
            if (
                target instanceof HTMLScriptElement &&
                target.src.includes(SITE_SCRIPTS)
            ) {
                loseScript(target);
            }
        },
        { capture: true },
    );
    window.addEventListener('DOMContentLoaded', explainShape);
    window.addEventListener('load', () => lookBack(hasNeverCome));
    lookBack(hasFailed);
    window.setTimeout(fail, LONGEST_WAIT);
}
