import { initFooter } from '~/scripts/footer';
import { initDrawingHovers } from '~/scripts/motion';
import { initMovingRows, layerSpan, type Span } from '~/scripts/moving-row';
import { initOrderBar } from '~/scripts/order-bar';
import { heldRowSpan } from '~/scripts/pages/held-section';

import { findDishElements } from './dish-carousel';
import { DishRow } from './dish-row';
import { DishSlider } from './dish-slider';
import { DishWheel, findWheelElements } from './dish-wheel';
import { createLayerStack } from './layers';
import { Reveals } from './reveals';

const HOME_SELECTOR = '[data-mino-home]';

function initHome(): void {
    const root = document.querySelector<HTMLElement>(HOME_SELECTOR);
    if (!root) {
        return;
    }

    const layers = createLayerStack();
    const dishes = findDishElements(root);
    const wheel = findWheelElements(root);
    if (dishes && wheel) {
        new DishWheel(dishes, wheel, layers);
    } else if (dishes && layers) {
        new DishSlider(dishes, layers);
    } else if (dishes) {
        new DishRow(dishes);
    }

    layers?.start();
    if (layers) {
        new Reveals(root, layers).start();
    }
    initOrderBar(layers ? (footer) => layers.edgeAbove(footer) : undefined);
    initFooter(layers ? (footer) => layers.edgeAbove(footer) : undefined);
    initMovingRows(root, (track) => {
        const layer = layers?.layerOf(track);

        if (!layers || !layer) {
            return null;
        }

        const inLayer = (): Span => layerSpan(track, layers, layer);

        return heldRowSpan(track, inLayer) ?? inLayer;
    });
    initDrawingHovers(root);
}

initHome();
