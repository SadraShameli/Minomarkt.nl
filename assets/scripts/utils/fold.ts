import { MOTION_QUERY } from '~/scripts/utils';

interface Fold {
    box: HTMLElement;
    opens: boolean;
    show: (visible: boolean) => void;
    settle?: () => void;
}

const TIMING: KeyframeAnimationOptions = {
    duration: 320,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
};

const running = new WeakMap<HTMLElement, Animation>();

function heightOf(box: HTMLElement): string {
    return `${String(box.getBoundingClientRect().height)}px`;
}

export function fold({ box, opens, show, settle }: Fold): void {
    const finish = (): void => {
        running.delete(box);
        delete box.dataset['minoFolding'];
        show(opens);
        settle?.();
    };
    if (!window.matchMedia(MOTION_QUERY).matches) {
        finish();
        return;
    }

    const interrupted = running.get(box);
    if (!interrupted) {
        show(!opens);
    }
    const from = heightOf(box);
    interrupted?.cancel();
    show(opens);
    const to = heightOf(box);
    show(true);

    box.dataset['minoFolding'] = opens ? 'opening' : 'closing';
    const animation = box.animate(
        [
            { height: from, overflow: 'clip' },
            { height: to, overflow: 'clip' },
        ],
        TIMING,
    );
    animation.addEventListener('finish', finish);
    running.set(box, animation);
}
