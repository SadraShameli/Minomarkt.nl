import type { Layer, LayerStack } from '~/scripts/home/layers';

import type { Span } from './row-shift';

const ENTER_LINE = 0.75;
const LEAVE_LINE = 0.35;

export function pageSpan(track: HTMLElement): Span {
    const viewport = window.innerHeight;
    const top = track.getBoundingClientRect().top + window.scrollY;

    return {
        end: top + track.offsetHeight - viewport * LEAVE_LINE,
        start: Math.max(0, top - viewport * ENTER_LINE),
    };
}

export function layerSpan(
    track: HTMLElement,
    layers: LayerStack,
    layer: Layer,
): Span {
    const viewport = window.innerHeight;
    const release = layers.release(layer);
    const top =
        track.getBoundingClientRect().top -
        layer.panel.getBoundingClientRect().top;
    const late = top - viewport * ENTER_LINE;

    return {
        end: release + top + track.offsetHeight - viewport * LEAVE_LINE,
        start: late > 0 ? release + late : layers.resting(layer.element),
    };
}
