interface Spring {
    readonly damping: number;
    readonly stiffness: number;
}

export interface Point {
    readonly x: number;
    readonly y: number;
}

interface Swing {
    readonly place: number;
    readonly speed: number;
}

interface FollowingSpring {
    readonly moveTo: (goal: Point) => void;
    readonly stop: () => void;
}

const LONGEST_FRAME = 40;
const SECOND = 1000;
const AT_REST = { distance: 0.001, speed: 0.01 } as const;

export function swingTo(
    goal: number,
    { place, speed }: Swing,
    { damping, stiffness }: Spring,
    milliseconds: number,
): Swing {
    const steps = Math.max(1, Math.ceil(milliseconds));
    const seconds = milliseconds / steps / SECOND;
    let next = { place, speed };
    for (let step = 0; step < steps; step += 1) {
        const pull = stiffness * (goal - next.place) - damping * next.speed;
        const faster = next.speed + pull * seconds;
        next = { place: next.place + faster * seconds, speed: faster };
    }

    return next;
}

function isAtRest(goal: number, { place, speed }: Swing): boolean {
    return (
        Math.abs(goal - place) <= AT_REST.distance &&
        Math.abs(speed) <= AT_REST.speed
    );
}

export function startSpring(
    spring: Spring,
    start: Point,
    show: (place: Point) => void,
): FollowingSpring {
    let goal = start;
    let x: Swing = { place: start.x, speed: 0 };
    let y: Swing = { place: start.y, speed: 0 };
    let frame = 0;
    let shownAt = 0;

    const swing = (now: number): void => {
        const passed = Math.min(LONGEST_FRAME, Math.max(0, now - shownAt));
        shownAt = now;
        x = swingTo(goal.x, x, spring, passed);
        y = swingTo(goal.y, y, spring, passed);
        const isDone = isAtRest(goal.x, x) && isAtRest(goal.y, y);
        frame = isDone ? 0 : window.requestAnimationFrame(swing);
        show(isDone ? goal : { x: x.place, y: y.place });
    };

    return {
        moveTo: (next) => {
            goal = next;
            if (frame === 0) {
                shownAt = performance.now();
                frame = window.requestAnimationFrame(swing);
            }
        },
        stop: () => {
            window.cancelAnimationFrame(frame);
            frame = 0;
        },
    };
}
