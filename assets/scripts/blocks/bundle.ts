import { Modal } from 'bootstrap';

import type { CartResponse } from '~/scripts/types';

import { BuyModalContent } from '~/scripts/components/buy-modal-content';
import {
    getGroups,
    isActiveInput,
    validateGroup,
} from '~/scripts/components/product-options';
import { CartAction } from '~/scripts/types';
import {
    ajax,
    applyCartResponse,
    emit,
    emitCartErrorToast,
    readAnalyticsItem,
    withLoading,
} from '~/scripts/utils';

const ADD_SELECTOR = '[data-mino-bundle-add]';
const CONFIGURE_SELECTOR = ADD_SELECTOR + '[data-mino-bundle-needs-config="1"]';
const bundleIdOf = (trigger: HTMLElement): number =>
    Number(trigger.dataset.minoBundleAdd);
const MODAL_ID = 'mino-bundle-configure';
const BODY_SELECTOR = '[data-mino-bundle-configure-body]';
const CONFIRM_SELECTOR = '[data-mino-bundle-configure-confirm]';
const ERROR_SELECTOR = '[data-mino-bundle-configure-error]';
const NEXT_SELECTOR = '[data-mino-bundle-configure-next]';
const BACK_SELECTOR = '[data-mino-bundle-configure-back]';
const STEP_SELECTOR = '[data-mino-bundle-step]';
const DOT_SELECTOR = '[data-mino-bundle-progress-dot]';

function reportBundleAdded(bundleId: number): void {
    const trigger = document.querySelector<HTMLElement>(
        `${ADD_SELECTOR}[data-mino-bundle-add="${bundleId}"]`,
    );
    const item = trigger === null ? null : readAnalyticsItem(trigger);
    if (item !== null) {
        emit('mino:bundle:added', { item });
    }
}

let pendingBundleId = 0;
let currentStep = 0;

function setError(modalEl: HTMLElement, message: string): void {
    const errorEl = modalEl.querySelector<HTMLElement>(ERROR_SELECTOR);
    if (!errorEl) {
        return;
    }
    errorEl.hidden = message === '';
    errorEl.textContent = message;
}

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

function firstSelectionError(scope: HTMLElement): string | null {
    for (const root of scope.querySelectorAll<HTMLElement>(
        '[data-mino-product-options]',
    )) {
        for (const group of getGroups(root)) {
            const result = validateGroup(group);
            if (!result.valid) {
                return result.error ?? window.MinoData.i18n.error;
            }
        }
    }
    return null;
}

function steps(modalEl: HTMLElement): HTMLElement[] {
    return Array.from(modalEl.querySelectorAll<HTMLElement>(STEP_SELECTOR));
}

function toggleHidden(
    modalEl: HTMLElement,
    selector: string,
    hidden: boolean,
): void {
    const el = modalEl.querySelector<HTMLElement>(selector);
    if (el) {
        el.hidden = hidden;
    }
}

function showStep(modalEl: HTMLElement, index: number): void {
    const all = steps(modalEl);
    if (all.length === 0) {
        return;
    }

    currentStep = Math.max(0, Math.min(index, all.length - 1));
    const isLast = currentStep === all.length - 1;

    all.forEach((step, i) => {
        step.classList.toggle(
            'mino-bundle-configure__step--active',
            i === currentStep,
        );
    });

    modalEl.querySelectorAll<HTMLElement>(DOT_SELECTOR).forEach((dot, i) => {
        dot.classList.toggle(
            'mino-bundle-configure__progress-dot--active',
            i === currentStep,
        );
        dot.classList.toggle(
            'mino-bundle-configure__progress-dot--done',
            i < currentStep,
        );
    });

    const back = modalEl.querySelector<HTMLButtonElement>(BACK_SELECTOR);
    if (back) {
        back.disabled = currentStep === 0;
    }
    toggleHidden(modalEl, NEXT_SELECTOR, isLast);
    toggleHidden(modalEl, CONFIRM_SELECTOR, !isLast);

    const scroller = modalEl.querySelector<HTMLElement>('.modal-body');
    if (scroller) {
        scroller.scrollTop = 0;
    }

    setError(modalEl, '');
}

async function addBundle(
    bundleId: number,
    selections: Record<string, string>,
    trigger: HTMLElement,
): Promise<void> {
    await withLoading(trigger, async () => {
        try {
            const response = await ajax<CartResponse>(
                CartAction.BundleAdd,
                {
                    bundle_id: bundleId,
                    ...selections,
                },
                { dedupe: true },
            );
            applyCartResponse(response, { updateCartPage: true });
            reportBundleAdded(bundleId);
        } catch (error) {
            emitCartErrorToast(error);
        }
    });
}

async function openConfigure(
    bundleId: number,
    trigger: HTMLElement,
): Promise<void> {
    const modalEl = document.getElementById(MODAL_ID);
    const body = modalEl?.querySelector<HTMLElement>(BODY_SELECTOR);
    if (!modalEl || !body) {
        return;
    }

    await BuyModalContent.bundle.open(bundleId, trigger, body, () => {
        pendingBundleId = bundleId;
        showStep(modalEl, 0);
        modalEl.addEventListener(
            'hidden.bs.modal',
            () => BuyModalContent.bundle.restoreFocus(trigger),
            { once: true },
        );
        Modal.getOrCreateInstance(modalEl).show(trigger);
    });
}

function bindModal(modalEl: HTMLElement): void {
    const confirmBtn =
        modalEl.querySelector<HTMLButtonElement>(CONFIRM_SELECTOR);
    const nextBtn = modalEl.querySelector<HTMLButtonElement>(NEXT_SELECTOR);
    const backBtn = modalEl.querySelector<HTMLButtonElement>(BACK_SELECTOR);
    const body = modalEl.querySelector<HTMLElement>(BODY_SELECTOR);
    if (!confirmBtn || !body) {
        return;
    }

    body.addEventListener('change', () => setError(modalEl, ''));

    nextBtn?.addEventListener('click', () => {
        const current = steps(modalEl)[currentStep];
        if (current) {
            const error = firstSelectionError(current);
            if (error) {
                setError(modalEl, error);
                return;
            }
        }
        showStep(modalEl, currentStep + 1);
    });

    backBtn?.addEventListener('click', () => {
        showStep(modalEl, currentStep - 1);
    });

    confirmBtn.addEventListener('click', async () => {
        const error = firstSelectionError(body);
        if (error) {
            const badStep = steps(modalEl).findIndex(
                (step) => firstSelectionError(step) !== null,
            );
            if (badStep >= 0) {
                showStep(modalEl, badStep);
            }
            setError(modalEl, error);
            return;
        }

        const selections = collectSelections(body);

        await withLoading(confirmBtn, async () => {
            try {
                const response = await ajax<CartResponse>(
                    CartAction.BundleAdd,
                    {
                        bundle_id: pendingBundleId,
                        ...selections,
                    },
                    { dedupe: true },
                );
                Modal.getOrCreateInstance(modalEl).hide();
                applyCartResponse(response, { updateCartPage: true });
                reportBundleAdded(pendingBundleId);
            } catch (err) {
                emitCartErrorToast(err);
            }
        });
    });
}

function init(): void {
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
            void openConfigure(bundleId, trigger);
        } else {
            BuyModalContent.cancelPendingOpen();
            void addBundle(bundleId, {}, trigger);
        }
    });

    const modalEl = document.getElementById(MODAL_ID);
    if (modalEl) {
        bindModal(modalEl);
    }
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}
