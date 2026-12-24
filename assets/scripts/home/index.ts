import { initFooter } from '~/scripts/footer';
import { initDrawingHovers } from '~/scripts/motion';
import { initMovingRows } from '~/scripts/moving-row';
import { initOrderBar } from '~/scripts/order-bar';

import { DISH_RUNWAY_SELECTOR } from './dish-scroll';
import { DishShow, findDishElements } from './dish-show';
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
    if (dishes) {
        new DishShow(dishes, layers !== null);
    }

    layers?.start();
    if (layers) {
        new Reveals(root, layers).start();
    }
    initOrderBar(
        layers ? (footer) => layers.edgeAbove(footer) : undefined,
        root.querySelector<HTMLElement>(DISH_RUNWAY_SELECTOR),
    );
    initFooter(layers ? (footer) => layers.edgeAbove(footer) : undefined);
    initMovingRows(root);
    initDrawingHovers(root);
}

initHome();
