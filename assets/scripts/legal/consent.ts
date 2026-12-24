import { enterFoldContent } from '~/scripts/motion';
import {
    ConsentKind,
    currentChoice,
    emit,
    fold,
    MOTION_QUERY,
    onChoiceSaved,
    saveChoice,
} from '~/scripts/utils';

import { initSwitchCrumbs } from './switch-crumbs';

const SELECTORS = {
    switches: '[data-mino-consent-switches]',
    input: '[data-mino-consent-switch]',
    item: '[data-mino-switch-item]',
    toggle: '[data-mino-switch-toggle]',
} as const;

function foldText(item: HTMLElement, toggle: Element, text: HTMLElement): void {
    const opens = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(opens));
    fold({
        box: item,
        opens,
        show: (visible) => {
            text.hidden = !visible;
        },
    });
    if (opens && window.matchMedia(MOTION_QUERY).matches) {
        enterFoldContent([...text.children]);
    }
}

function initTexts(switches: HTMLElement): void {
    for (const item of switches.querySelectorAll<HTMLElement>(SELECTORS.item)) {
        const toggle = item.querySelector(SELECTORS.toggle);
        const text = item.querySelector<HTMLElement>('[hidden]');
        if (toggle && text) {
            toggle.addEventListener('click', () =>
                foldText(item, toggle, text),
            );
        }
    }
}

export function initConsent(page: HTMLElement): void {
    const switches = page.querySelector<HTMLElement>(SELECTORS.switches);
    if (!switches) {
        return;
    }
    const inputs = [
        ...switches.querySelectorAll<HTMLInputElement>(SELECTORS.input),
    ];
    const isOn = (kind: ConsentKind): boolean =>
        inputs.some((input) => input.value === String(kind) && input.checked);
    const show = (): void => {
        const choice = currentChoice();
        for (const kind of Object.values(ConsentKind)) {
            for (const input of inputs) {
                if (input.value === String(kind)) {
                    input.checked = choice[kind];
                }
            }
        }
    };

    show();
    onChoiceSaved(show);
    initTexts(switches);
    initSwitchCrumbs(switches);
    switches.addEventListener('change', () => {
        saveChoice({
            [ConsentKind.Statistics]: isOn(ConsentKind.Statistics),
            [ConsentKind.Marketing]: isOn(ConsentKind.Marketing),
        });
        emit('mino:toast', {
            type: 'success',
            message: switches.dataset.minoConsentSaved ?? '',
        });
    });
}
