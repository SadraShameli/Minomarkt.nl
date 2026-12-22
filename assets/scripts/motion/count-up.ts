import type { Stage } from './stage';

import { spokenLabel, textNodes } from './split-text';

const NUMBER = /\d+(?:\.\d{3})*/;
const NUMBER_CLASS = 'mino-entrance__number';
const DURATION = 1100;

export function countUp(
    element: HTMLElement,
    delay: number,
    stage: Stage,
): void {
    const node = textNodes(element).find(({ data }) => NUMBER.test(data));
    const match = node ? NUMBER.exec(node.data) : null;
    if (!node || !match) {
        return;
    }

    const [text] = match;
    const end = Number(text.replaceAll('.', ''));
    if (end === 0) {
        return;
    }

    const number = document.createElement('span');
    number.className = NUMBER_CLASS;
    number.setAttribute('aria-hidden', 'true');
    number.textContent = text;
    const label = spokenLabel(text);
    const before = document.createTextNode(node.data.slice(0, match.index));
    const after = document.createTextNode(
        node.data.slice(match.index + text.length),
    );
    node.replaceWith(before, number, label, after);
    number.style.width = `${String(number.getBoundingClientRect().width)}px`;

    const clock = number.animate([], { delay, duration: DURATION });
    const format = (value: number): string =>
        text.includes('.') ? value.toLocaleString('nl-NL') : String(value);
    let frame = 0;
    const update = (): void => {
        const progress = clock.effect?.getComputedTiming().progress ?? 0;
        number.textContent = format(
            Math.round(end * (1 - (1 - progress) ** 3)),
        );
        frame = requestAnimationFrame(update);
    };
    const stop = (): void => {
        cancelAnimationFrame(frame);
        number.textContent = text;
    };
    clock.finished.then(stop, stop);
    update();

    stage.add(clock);
    stage.onClear(() => {
        stop();
        before.replaceWith(node);
        number.remove();
        label.remove();
        after.remove();
    });
}
