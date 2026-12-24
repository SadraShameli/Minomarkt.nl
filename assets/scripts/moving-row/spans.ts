import type { Layer, LayerStack } from '~/scripts/home/layers';

import type { Span } from './row-shift';

const ROW_SELECTOR = '[data-mino-row]';
const ENTER_LINE = 0.75;
const LEAVE_LINE = 0.18;
const FASTEST_PACE = 1.3;

function whole(track: HTMLElement): Element {
    return track.closest(ROW_SELECTOR) ?? track;
}

export function pageSpan(track: HTMLElement): Span {
    const viewport = window.innerHeight;
    const top = whole(track).getBoundingClientRect().top + window.scrollY;
    const start = Math.max(0, top - viewport * ENTER_LINE);
    const end = Math.min(
        top - viewport * LEAVE_LINE,
        document.documentElement.scrollHeight - viewport,
    );

    return { end, start, travel: Math.max(0, end - start) * FASTEST_PACE };
}

export function layerSpan(
    track: HTMLElement,
    layers: LayerStack,
    layer: Layer,
): Span {
    const viewport = window.innerHeight;
    const release = layers.release(layer);
    const top =
        whole(track).getBoundingClientRect().top -
        layer.panel.getBoundingClientRect().top;
    const late = top - viewport * ENTER_LINE;

    return {
        end: release + top - viewport * LEAVE_LINE,
        start: late > 0 ? release + late : layers.resting(layer.element),
    };
}
