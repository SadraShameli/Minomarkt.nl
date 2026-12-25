import type { CartResponse } from '~/scripts/types';

import { BuyModalContent } from '~/scripts/components/buy-modal-content';
import { LineChange } from '~/scripts/components/line-change';
import { OrderWindow } from '~/scripts/components/order-window';
import {
    chosenNames,
    fillChoices,
    firstInvalidGroup,
    firstLostGroup,
    isActiveInput,
    noteLostChoices,
    optionCosts,
    showInvalidGroup,
} from '~/scripts/components/product-options';
import { CartAction } from '~/scripts/types';
import {
    ajax,
    applyCartResponse,
    emit,
    emitCartErrorToast,
    holdPress,
    isBusy,
    MOTION_QUERY,
    on,
    withLoading,
} from '~/scripts/utils';

const ADD_SELECTOR = '[data-mino-bundle-add]';
const CONFIGURE_SELECTOR = ADD_SELECTOR + '[data-mino-bundle-needs-config="1"]';
const bundleIdOf = (trigger: HTMLElement): number =>
    Number(trigger.dataset.minoBundleAdd);
const WINDOW_ID = 'mino-bundle-configure';
const FORM_SELECTOR = '[data-mino-bundle-configure-form]';
const SCROLLER_SELECTOR = '[data-mino-window-scroll]';
const LABEL_SELECTOR = '[data-mino-window-label]';
const NEXT_SELECTOR = '[data-mino-bundle-configure-next]';
const BACK_SELECTOR = '[data-mino-bundle-configure-back]';
const STEP_SELECTOR = '[data-mino-bundle-step]';
const STEP_TITLE_SELECTOR = '[data-mino-bundle-step-title]';
const GOTO_SELECTOR = '[data-mino-bundle-goto]';
const TASK_SELECTOR = '[data-mino-bundle-task]';
const CHOICES_SELECTOR = '[data-mino-bundle-choices]';
const DONE_CLASS = 'mino-window__step--done';
const BACKWARD_CLASS = 'mino-window__part--backward';

function collectSelections(scope: HTMLElement): Record<string, string> {
    const flat: Record<string, string> = {};

    for (const item of scope.querySelectorAll<HTMLElement>(
        '[data-mino-bundle-item-index]',
    )) {
        const index = item.dataset.minoBundleItemIndex ?? '';
        for (const group of item.querySelectorAll<HTMLElement>(
            '[data-mino-option-group]',
        )) {
            const groupKey = group.dataset.minoOptionGroup ?? '';
            const checked = Array.from(
                group.querySelectorAll<HTMLInputElement>(
                    '[data-mino-option-input]',
                ),
            ).filter(isActiveInput);

            checked.forEach((input, i) => {
                flat[`selections[${index}][${groupKey}][${i}]`] = input.value;
            });
        }
    }

    return flat;
}

function bringStepIntoView(button: HTMLElement): void {
    const row = button.closest('ol');
    if (!row) {
        return;
    }

    const place = button.getBoundingClientRect();
    const view = row.getBoundingClientRect();
    row.scrollBy({
        behavior: window.matchMedia(MOTION_QUERY).matches
            ? 'smooth'
            : 'instant',
        left: place.left + place.width / 2 - view.left - view.width / 2,
    });
}

async function addBundle(
    bundleId: number,
    quantity: number,
    selections: Record<string, string>,
    trigger: HTMLElement,
    onAdded?: () => void,
    change: LineChange | null = null,
): Promise<void> {
    if (isBusy(trigger)) {
        return;
    }

    await withLoading(trigger, async () => {
        try {
            const response = await ajax<CartResponse>(
                change ? CartAction.BundleChange : CartAction.BundleAdd,
                {
                    ...(change
                        ? { bundle_token: change.key }
                        : { bundle_id: bundleId }),
                    quantity,
                    ...selections,
                },
                { dedupe: true },
            );
            onAdded?.();
            applyCartResponse(response, { updateCartPage: true });
            if (response.addedPackage) {
                emit('mino:bundle:added', { item: response.addedPackage });
            }
        } catch (error) {
            emitCartErrorToast(error);
        }
    });
}

class BundleWindow {
    private currentStep = 0;
    private reachedStep = 0;
    private change: LineChange | null = null;

    constructor(private readonly orderWindow: OrderWindow) {
        const { element } = orderWindow;
        element.addEventListener('submit', (event) => {
            event.preventDefault();
            void this.advance();
        });
        element.addEventListener('click', ({ target }) => {
            if (!(target instanceof Element)) {
                return;
            }
            const step = target.closest<HTMLElement>(GOTO_SELECTOR);
            if (step) {
                this.goTo(Number(step.dataset.minoBundleGoto));
            } else if (target.closest(BACK_SELECTOR)) {
                this.goTo(this.currentStep - 1);
            }
        });
        on('mino:product-options:change', () => this.refresh());
        on('mino:qty:change', () => this.refresh());
    }

    async open(bundleId: number, trigger: HTMLElement): Promise<void> {
        holdPress()();
        await this.orderWindow.open(bundleId, trigger, () => {
            this.reachedStep = 0;
            this.change = LineChange.of(trigger);
            if (this.change) {
                this.fillIn(this.change);
            }
            this.show(this.startWithLostChoice());
        });
    }

    private startWithLostChoice(): number {
        const lost = this.steps().map(firstLostGroup);
        const index = lost.findIndex((group) => group !== null);
        const group = lost[index];
        if (group) {
            this.orderWindow.beginAt(() => showInvalidGroup(group));
        }

        return Math.max(0, index);
    }

    private fillIn(change: LineChange): void {
        const steps = this.steps();
        for (const step of steps) {
            fillChoices(
                step,
                change.choicesOf(step.dataset.minoBundleItemIndex ?? ''),
            );
        }
        this.reachedStep = steps.length;
        this.orderWindow.setQuantity(change.quantity);
        const task =
            this.orderWindow.body.querySelector<HTMLElement>(TASK_SELECTOR);
        if (task) {
            task.textContent = task.dataset.minoLabelChange ?? '';
        }
    }

    private steps(): HTMLElement[] {
        return Array.from(
            this.orderWindow.body.querySelectorAll<HTMLElement>(STEP_SELECTOR),
        );
    }

    private show(index: number): void {
        const steps = this.steps();
        const isBackward = index < this.currentStep;
        const isLast = index === steps.length - 1;
        this.currentStep = index;
        this.reachedStep = Math.max(this.reachedStep, index);

        steps.forEach((step, i) => {
            step.classList.toggle(BACKWARD_CLASS, isBackward);
            step.hidden = i !== index;
        });
        const step = steps[index];
        if (step) {
            noteLostChoices(step);
        }

        const { body } = this.orderWindow;
        body.querySelectorAll<HTMLButtonElement>(GOTO_SELECTOR).forEach(
            (button, i) => {
                button.classList.toggle(
                    DONE_CLASS,
                    i < this.reachedStep &&
                        i !== index &&
                        !firstLostGroup(steps[i] ?? button),
                );
                if (i === index) {
                    button.setAttribute('aria-current', 'step');
                    bringStepIntoView(button);
                } else {
                    button.removeAttribute('aria-current');
                }
            },
        );

        const back = body.querySelector<HTMLButtonElement>(BACK_SELECTOR);
        if (back) {
            back.hidden = index === 0;
        }
        const label = body.querySelector<HTMLElement>(LABEL_SELECTOR);
        if (label) {
            label.textContent = this.change
                ? window.MinoData.i18n.cartSave
                : ((isLast
                      ? label.dataset.minoLabelLast
                      : label.dataset.minoLabelNext) ?? '');
        }
        body.querySelectorAll(SCROLLER_SELECTOR).forEach((scroller) => {
            scroller.scrollTop = 0;
        });
        this.refresh();
    }

    private refresh(): void {
        const { body } = this.orderWindow;
        const form = body.querySelector<HTMLElement>(FORM_SELECTOR);
        if (!form) {
            return;
        }

        const steps = this.steps();
        const price = steps.reduce(
            (sum, step) =>
                sum +
                optionCosts(step) * Number(step.dataset.minoBundleQuantity),
            Number(form.dataset.minoBundlePrice),
        );
        this.orderWindow.showTotal(price);

        body.querySelectorAll<HTMLElement>(CHOICES_SELECTOR).forEach(
            (choices, i) => {
                const step = steps[i];
                choices.textContent =
                    step && i <= this.reachedStep && !firstLostGroup(step)
                        ? chosenNames(step).join(', ')
                        : (choices.dataset.minoLabelWaiting ?? '');
            },
        );
    }

    private isValid(step: HTMLElement | undefined): boolean {
        const group = step ? firstInvalidGroup(step) : null;
        if (group) {
            showInvalidGroup(group);
        }
        return group === null;
    }

    private goTo(index: number): void {
        const steps = this.steps();
        if (!steps[index] || index === this.currentStep) {
            return;
        }

        const unfinished = steps
            .slice(0, index)
            .findIndex((step) => firstInvalidGroup(step) !== null);
        const next = unfinished < 0 ? index : unfinished;
        if (next === this.currentStep) {
            this.isValid(steps[next]);

            return;
        }

        this.show(next);
        this.orderWindow.focus(
            steps[next]?.querySelector<HTMLElement>(STEP_TITLE_SELECTOR) ??
                null,
        );
    }

    private async advance(): Promise<void> {
        if (this.orderWindow.isClosing) {
            return;
        }

        const steps = this.steps();
        if (!this.change && this.currentStep < steps.length - 1) {
            holdPress()();
            this.goTo(this.currentStep + 1);
            return;
        }

        const invalidStep = steps.findIndex(
            (step) => firstInvalidGroup(step) !== null,
        );
        if (invalidStep >= 0) {
            if (invalidStep !== this.currentStep) {
                this.show(invalidStep);
            }
            this.isValid(steps[invalidStep]);
            return;
        }

        await this.add();
    }

    private async add(): Promise<void> {
        const form =
            this.orderWindow.body.querySelector<HTMLElement>(FORM_SELECTOR);
        const button = form?.querySelector<HTMLElement>(NEXT_SELECTOR);
        if (!form || !button) {
            return;
        }

        await addBundle(
            Number(form.dataset.minoBundleId),
            this.orderWindow.quantity(),
            collectSelections(form),
            button,
            () => {
                if (this.orderWindow.body.contains(form)) {
                    this.orderWindow.hide();
                }
            },
            this.change,
        );
    }
}

function init(): void {
    const orderWindow = OrderWindow.create({
        id: WINDOW_ID,
        content: BuyModalContent.bundle,
        triggers: CONFIGURE_SELECTOR,
        idOf: bundleIdOf,
    });
    const bundleWindow = orderWindow ? new BundleWindow(orderWindow) : null;

    BuyModalContent.bundle.bindIntent(CONFIGURE_SELECTOR, bundleIdOf);
    document.addEventListener('click', (event) => {
        const target = event.target as HTMLElement | null;
        const trigger = target?.closest<HTMLElement>(ADD_SELECTOR);
        if (!trigger) {
            return;
        }
        const bundleId = bundleIdOf(trigger);
        if (!(bundleId > 0)) {
            return;
        }
        event.preventDefault();

        if (trigger.matches(CONFIGURE_SELECTOR)) {
            void bundleWindow?.open(bundleId, trigger);
        } else {
            BuyModalContent.cancelPendingOpen();
            void addBundle(bundleId, 1, {}, trigger);
        }
    });
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}
