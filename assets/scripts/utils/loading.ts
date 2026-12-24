import { Outcome, pack, Package } from './packing';
import { holdPress } from './press-guard';

export const LOADING_CLASS = 'is-loading';

type Release = (outcome?: Outcome) => void;

interface Waiting<T> {
    outcomeOf?: (result: T) => Outcome;
    packing?: Package;
}

export const ORDERING: Waiting<Outcome> = {
    outcomeOf: (outcome) => outcome,
};

export function markBusy(element: HTMLElement, packing = Package.Bag): Release {
    const releasePress = holdPress();
    const finish = pack(element, packing);
    element.classList.add(LOADING_CLASS);
    element.setAttribute('aria-busy', 'true');

    return (outcome = Outcome.Left) => {
        element.classList.remove(LOADING_CLASS);
        element.removeAttribute('aria-busy');
        finish(outcome);
        releasePress();
    };
}

export async function withLoading<T>(
    element: HTMLElement,
    asyncFn: () => Promise<T>,
    { outcomeOf, packing }: Waiting<T> = {},
): Promise<T> {
    const release = markBusy(element, packing);
    let outcome = Outcome.Failed;

    try {
        const result = await asyncFn();
        outcome = outcomeOf?.(result) ?? Outcome.Left;

        return result;
    } finally {
        release(outcome);
    }
}
