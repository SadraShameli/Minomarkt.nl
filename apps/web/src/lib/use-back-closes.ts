import { useEffect, useEffectEvent } from 'react';

const AddressChange = {
    Push: 'pushState',
    Replace: 'replaceState',
} as const;

type AddressChange = (typeof AddressChange)[keyof typeof AddressChange];

interface Address {
    readonly change: AddressChange;
    readonly state: unknown;
    readonly url: string;
}

interface OpenWindow {
    readonly close: () => void;
}

type WriteAddress = History['pushState'];

const WINDOW_MARK = 'minoWindow';

const openWindows: OpenWindow[] = [];
let writers: Readonly<Record<AddressChange, WriteAddress>> | null = null;
let isReturning = false;
let opened = '';
let changed: Address | null = null;

function write({ change, state, url }: Address): void {
    writers?.[change](state, '', url);
}

function asObject(state: unknown): object {
    return typeof state === 'object' && state !== null ? state : {};
}

function marked(state: unknown): object {
    return { ...asObject(state), [WINDOW_MARK]: true };
}

function unmarked(state: unknown): object {
    return { ...asObject(state), [WINDOW_MARK]: undefined };
}

function isMarked(state: unknown): boolean {
    return Reflect.get(asObject(state), WINDOW_MARK) === true;
}

function isAtWindow(): boolean {
    return isMarked(window.history.state);
}

function dropCopiedMark(): void {
    if (isAtWindow()) {
        write({
            change: AddressChange.Replace,
            state: unmarked(window.history.state),
            url: window.location.href,
        });
    }
}

function isGoingBack(): boolean {
    return isReturning;
}

function keepScrollPlace(): void {
    const { history } = window;
    history.scrollRestoration = 'manual';
    window.setTimeout(() => {
        history.scrollRestoration = 'auto';
    }, 0);
}

function addStep(): void {
    changed = null;
    opened = window.location.href;
    write({
        change: AddressChange.Push,
        state: marked(window.history.state),
        url: opened,
    });
}

function leaveStep(): void {
    isReturning = true;
    window.history.back();
}

function leaveEmptyStep(): void {
    if (openWindows.length === 0 && isAtWindow()) {
        opened = window.location.href;
        leaveStep();
    }
}

function settle(): void {
    const address = changed;
    changed = null;
    dropCopiedMark();
    if (window.location.href !== opened) {
        return;
    }
    keepScrollPlace();
    if (address) {
        write(address);
        opened = window.location.href;
    }
}

function arrive(event: PopStateEvent): void {
    if (isReturning) {
        isReturning = false;
        settle();
        if (openWindows.length > 0) {
            addStep();
        }
    } else if (openWindows.length > 0) {
        const front = openWindows.pop();
        settle();
        if (openWindows.length > 0) {
            addStep();
        }
        front?.close();
    } else if (isAtWindow()) {
        leaveEmptyStep();
    } else {
        return;
    }
    if (window.location.href === opened || isGoingBack()) {
        event.stopImmediatePropagation();
    }
}

function changeAddress(
    change: AddressChange,
    state: unknown,
    title: string,
    url?: string | URL | null,
): void {
    if (openWindows.length === 0 && !isReturning) {
        writers?.[change](
            isMarked(state) ? unmarked(state) : state,
            title,
            url,
        );
        return;
    }
    const { href } = window.location;
    const address = {
        state: unmarked(state),
        url: url ? new URL(url, href).href : href,
    };
    const isPushed =
        change === AddressChange.Push || changed?.change === AddressChange.Push;
    changed = {
        ...address,
        change: isPushed ? AddressChange.Push : AddressChange.Replace,
    };
    write({
        change: AddressChange.Replace,
        state: marked(state),
        url: address.url,
    });
}

function watch(): void {
    const { history } = window;
    writers = {
        [AddressChange.Push]: history.pushState.bind(history),
        [AddressChange.Replace]: history.replaceState.bind(history),
    };
    history.pushState = (state, title, url) =>
        changeAddress(AddressChange.Push, state, title, url);
    history.replaceState = (state, title, url) =>
        changeAddress(AddressChange.Replace, state, title, url);
    window.addEventListener('popstate', arrive, { capture: true });
    window.addEventListener('pageshow', ({ persisted }) => {
        if (persisted) {
            isReturning = false;
            leaveEmptyStep();
        }
    });
    leaveEmptyStep();
}

function hold(close: () => void): OpenWindow {
    const held = { close };
    openWindows.push(held);
    if (openWindows.length === 1 && !isReturning) {
        addStep();
    }
    return held;
}

function release(held: OpenWindow): void {
    const place = openWindows.indexOf(held);
    if (place === -1) {
        return;
    }
    openWindows.splice(place, 1);
    if (openWindows.length > 0 || isReturning || !isAtWindow()) {
        return;
    }
    if (changed?.change === AddressChange.Push) {
        const address = changed;
        changed = null;
        write({ ...address, change: AddressChange.Replace });
    } else {
        leaveStep();
    }
}

if (typeof window !== 'undefined') {
    watch();
}

export function useBackCloses(isOpen: boolean, close: () => void): void {
    const closeNow = useEffectEvent(close);

    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }
        const held = hold(() => closeNow());
        return () => release(held);
    }, [isOpen]);
}
