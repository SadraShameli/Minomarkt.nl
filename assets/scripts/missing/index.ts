import { MOTION_QUERY, ScrollReveals } from '~/scripts/utils';

import { readDrawings } from './drawings';
import { SlicedDish } from './sliced-dish';

enum DishSelector {
    Button = '[data-mino-missing-dish]',
    Roller = '[data-mino-missing-dish-roller]',
    Drawing = '[data-mino-missing-dish-drawing]',
    Status = '[data-mino-missing-dish-status]',
    Digit = '[data-mino-missing-digit]',
}

enum ChoicesSelector {
    Root = '[data-mino-missing-choices]',
    Reveal = '[data-mino-missing-reveal]',
}

const LIVE_CLASS = 'mino-missing-choices--live';

function initDish(): void {
    const button = document.querySelector<HTMLButtonElement>(
        DishSelector.Button,
    );
    const roller = button?.querySelector<HTMLElement>(DishSelector.Roller);
    const drawing = button?.querySelector<HTMLElement>(DishSelector.Drawing);
    const status = document.querySelector<HTMLElement>(DishSelector.Status);
    if (!button || !roller || !drawing || !status) {
        return;
    }

    const {
        minoMissingDish: dishes = '[]',
        minoMissingDishLabel: label = '',
        minoMissingDishOne: one = '',
        minoMissingDishMany: many = '',
    } = button.dataset;
    new SlicedDish(
        {
            button,
            digits: Array.from(
                document.querySelectorAll<HTMLElement>(DishSelector.Digit),
            ),
            drawing,
            roller,
            status,
        },
        readDrawings(dishes),
        { label, one, many },
    );
}

function initChoices(): void {
    const root = document.querySelector<HTMLElement>(ChoicesSelector.Root);
    if (root && window.matchMedia(MOTION_QUERY).matches) {
        new ScrollReveals(
            root,
            Array.from(
                root.querySelectorAll<HTMLElement>(ChoicesSelector.Reveal),
            ),
            LIVE_CLASS,
        ).start();
    }
}

initDish();
initChoices();
