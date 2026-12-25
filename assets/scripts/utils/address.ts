import { on } from './events';

export enum AddressChange {
    Push = 'pushState',
    Replace = 'replaceState',
}

interface Address {
    change: AddressChange;
    state: unknown;
    url: string;
}

const WINDOW_MARK = 'minoWindow';
const RETURNED = 'mino:address:returned';

function write({ change, state, url }: Address): void {
    if (window.minoTags) {
        window.minoTags.changeAddress(change, state, url);
    } else {
        window.history[change](state, '', url);
    }
}

function marked(state: unknown): object {
    return {
        ...(typeof state === 'object' ? state : null),
        [WINDOW_MARK]: true,
    };
}

function isMarked(state: unknown): state is object {
    return (
        typeof state === 'object' &&
        state !== null &&
        Reflect.get(state, WINDOW_MARK) === true
    );
}

function unmarked(state: unknown): unknown {
    return isMarked(state) ? { ...state, [WINDOW_MARK]: undefined } : state;
}

function isAtWindow(): boolean {
    return isMarked(window.history.state);
}

function keepScrollPlace(): void {
    const { history } = window;
    history.scrollRestoration = 'manual';
    window.setTimeout(() => {
        history.scrollRestoration = 'auto';
    });
}

export class WindowStep {
    private static held: WindowStep | null = null;

    private static isReturning = false;

    private static opened = '';

    private static changed: Address | null = null;

    public constructor(private readonly close: () => void) {}

    public static watch(): void {
        const arrive = (event: Event): void => this.arrive(event);
        window.addEventListener('popstate', arrive);
        document.addEventListener(RETURNED, arrive);
        window.addEventListener('pageshow', ({ persisted }) => {
            if (persisted) {
                this.isReturning = false;
                this.leaveEmptyStep();
            }
        });
        this.leaveEmptyStep();
    }

    public static keep(address: Address): boolean {
        if (!this.held && !this.isReturning) {
            return false;
        }

        const isPushed = [address.change, this.changed?.change].includes(
            AddressChange.Push,
        );
        this.changed = {
            ...address,
            change: isPushed ? AddressChange.Push : AddressChange.Replace,
        };
        write({
            change: AddressChange.Replace,
            state: marked(address.state),
            url: address.url,
        });

        return true;
    }

    public hold(): void {
        const isHeld = WindowStep.held !== null;
        WindowStep.held = this;
        if (!isHeld && !WindowStep.isReturning) {
            WindowStep.add();
        }
    }

    public release(): void {
        if (WindowStep.held !== this) {
            return;
        }

        WindowStep.held = null;
        const { changed, isReturning } = WindowStep;
        if (isReturning || !isAtWindow()) {
            return;
        }
        if (changed?.change === AddressChange.Push) {
            WindowStep.changed = null;
            write({ ...changed, change: AddressChange.Replace });
        } else {
            WindowStep.leave();
        }
    }

    private static add(): void {
        this.changed = null;
        this.opened = window.location.href;
        write({
            change: AddressChange.Push,
            state: marked(window.history.state),
            url: this.opened,
        });
    }

    private static leave(): void {
        this.isReturning = true;
        window.history.back();
    }

    private static leaveEmptyStep(): void {
        if (!this.held && isAtWindow()) {
            this.opened = window.location.href;
            this.leave();
        }
    }

    private static arrive(event: Event): void {
        const { held, isReturning } = this;
        if (isAtWindow()) {
            this.isReturning = false;
            this.leaveEmptyStep();
        } else if (isReturning) {
            this.isReturning = false;
            this.settle();
            if (held) {
                this.add();
            }
        } else if (held) {
            this.held = null;
            this.settle();
            held.close();
        } else {
            return;
        }
        if (window.location.href === this.opened || this.isReturning) {
            event.stopImmediatePropagation();
        }
    }

    private static settle(): void {
        const { changed } = this;
        this.changed = null;
        if (window.location.href !== this.opened) {
            return;
        }

        keepScrollPlace();
        if (changed && changed.url !== this.opened) {
            write(changed);
            this.opened = window.location.href;
        }
    }
}

export function changeAddress(
    change: AddressChange,
    url: string,
    state: unknown = null,
): void {
    const address = {
        change,
        state: unmarked(state),
        url: new URL(url, window.location.href).href,
    };
    if (!WindowStep.keep(address)) {
        write(address);
    }
}

export function onReturn(run: () => void): void {
    window.addEventListener('popstate', run);
    on(RETURNED, run);
}

WindowStep.watch();
