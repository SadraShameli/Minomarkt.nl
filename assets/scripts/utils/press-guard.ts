interface Press {
    control: Element | null;
    isPointed: boolean;
    x: number;
    y: number;
}

const REST_MS = 500;
const SAME_SPOT = 24;
const CONTROL = 'a, button, input, label, select, summary, textarea';

const resting = new Map<Press, number>();
let current: Press | null = null;

function pressOf({ clientX, clientY, detail, target }: MouseEvent): Press {
    return {
        control: target instanceof Element ? target.closest(CONTROL) : null,
        isPointed: detail > 0,
        x: clientX,
        y: clientY,
    };
}

function isSame(one: Press, other: Press): boolean {
    return (
        (one.control !== null && one.control === other.control) ||
        (one.isPointed &&
            other.isPointed &&
            Math.hypot(one.x - other.x, one.y - other.y) <= SAME_SPOT)
    );
}

export function holdPress(): () => void {
    const press = current;

    return () => {
        if (press) {
            resting.set(press, performance.now() + REST_MS);
        }
    };
}

export function isRepeatedPress(event: MouseEvent): boolean {
    const press = pressOf(event);
    const now = performance.now();
    for (const [earlier, until] of resting) {
        if (until <= now) {
            resting.delete(earlier);
        } else if (isSame(earlier, press)) {
            resting.set(earlier, now + REST_MS);

            return true;
        }
    }

    current = press;
    window.setTimeout(() => {
        if (current === press) {
            current = null;
        }
    });

    return false;
}
