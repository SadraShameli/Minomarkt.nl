import type { Choices } from '~/scripts/components/line-change';

import { emit, fold, MOTION_QUERY } from '~/scripts/utils';

type SelectionType = 'single' | 'multi';

enum LostChoice {
    Shown = 'shown',
    Unseen = 'unseen',
}

type GroupValidation = {
    valid: boolean;
    error?: string;
};

const ROOT_SELECTOR = '[data-mino-product-options]';
const GROUP_SELECTOR = '[data-mino-option-group]';
const INPUT_SELECTOR = '[data-mino-option-input]';
const ERROR_SELECTOR = '[data-mino-option-error]';
const ERROR_TEXT_SELECTOR = '[data-mino-option-error-text]';
const LABEL_SELECTOR = '[data-mino-option-label]';
const ITEM_SELECTOR = '[data-mino-option-item]';
const NAME_SELECTOR = '[data-mino-option-name]';
const MORE_SELECTOR = '[data-mino-option-more]';
const OPEN_CLASS = 'mino-product-options__group--open';
const FOLDED_CLASS = 'mino-product-options__item--folded';

const ALLERGENS = new Intl.ListFormat('nl');
const THOUSANDS = /\B(?=(\d{3})+$)/g;

let pressedChoice: HTMLInputElement | null = null;

export function formatCurrency(value: number): string {
    const { currency } = window.MinoData;
    const [whole = '', cents] = value.toFixed(currency.decimals).split('.');
    const thousands = whole.replace(THOUSANDS, currency.thousandSep);
    const formatted =
        cents === undefined
            ? thousands
            : thousands + currency.decimalSep + cents;
    return currency.position === 'left'
        ? `${currency.symbol}${formatted}`
        : `${formatted}${currency.symbol}`;
}

function getGroups(root: HTMLElement): HTMLFieldSetElement[] {
    return Array.from(
        root.querySelectorAll<HTMLFieldSetElement>(GROUP_SELECTOR),
    );
}

export function isActiveInput(input: HTMLInputElement): boolean {
    return input.checked && !input.matches(':disabled');
}

function getCheckedInputs(group: HTMLElement): HTMLInputElement[] {
    return Array.from(
        group.querySelectorAll<HTMLInputElement>(INPUT_SELECTOR),
    ).filter(isActiveInput);
}

function isConditionMet(
    group: HTMLFieldSetElement,
    selections: ReadonlyMap<string, readonly string[]>,
): boolean {
    const controllerKey = group.dataset.minoConditionGroup;
    if (controllerKey === undefined) {
        return true;
    }
    const allowed = (group.dataset.minoConditionOptions ?? '').split(',');
    return (selections.get(controllerKey) ?? []).some((slug) =>
        allowed.includes(slug),
    );
}

function showGroup(group: HTMLFieldSetElement): void {
    const revealed = group.disabled;
    group.hidden = false;
    group.disabled = false;
    if (revealed) {
        autoSelectRequiredSingle(group);
        refreshGroupState(group);
    }
}

function applyConditions(root: HTMLElement): void {
    const groups = getGroups(root);
    const visible = new Set<HTMLFieldSetElement>();
    const selections = new Map<string, string[]>();
    let grown = true;
    while (grown) {
        grown = false;
        for (const group of groups) {
            if (visible.has(group) || !isConditionMet(group, selections)) {
                continue;
            }
            visible.add(group);
            grown = true;
            showGroup(group);
            const key = group.dataset.minoOptionGroup ?? '';
            selections.set(key, [
                ...(selections.get(key) ?? []),
                ...getCheckedInputs(group).map((input) => input.value),
            ]);
        }
    }
    for (const group of groups) {
        if (!visible.has(group)) {
            group.hidden = true;
            group.disabled = true;
        }
    }
}

function limitText(text: string, limit: number, label: string): string {
    return text.replace('%1$d', String(limit)).replace('%2$s', () => label);
}

function validateGroup(group: HTMLElement): GroupValidation {
    if (group.matches(':disabled')) {
        return { valid: true };
    }
    const selectionType = (group.dataset.minoSelectionType ??
        'single') as SelectionType;
    const isRequired = group.dataset.minoIsRequired === '1';
    const min = Number.parseInt(group.dataset.minoMin ?? '0', 10);
    const max = Number.parseInt(group.dataset.minoMax ?? '0', 10);
    const checked = getCheckedInputs(group);
    const label =
        group.querySelector(LABEL_SELECTOR)?.textContent?.trim() ?? '';

    const { i18n } = window.MinoData;

    const lost = group.dataset.minoOptionLost;
    if (lost !== undefined) {
        return {
            valid: !isRequired && lost === (LostChoice.Shown as string),
            error: (isRequired
                ? i18n.optionGone
                : i18n.optionGoneOptional
            ).replace('%s', () => label),
        };
    }

    if (isRequired && checked.length === 0) {
        return {
            valid: false,
            error: i18n.optionMissing.replace('%s', () => label),
        };
    }

    const effectiveMin = Math.max(isRequired ? 1 : 0, min);
    if (checked.length > 0 && checked.length < effectiveMin) {
        return {
            valid: false,
            error: limitText(
                effectiveMin === 1
                    ? i18n.optionTooFewOne
                    : i18n.optionTooFewMany,
                effectiveMin,
                label,
            ),
        };
    }

    const effectiveMax = selectionType === 'single' ? 1 : max;
    if (effectiveMax > 0 && checked.length > effectiveMax) {
        return {
            valid: false,
            error: limitText(
                effectiveMax === 1
                    ? i18n.optionTooManyOne
                    : i18n.optionTooManyMany,
                effectiveMax,
                label,
            ),
        };
    }

    return { valid: true };
}

function checkedItems(scope: HTMLElement): HTMLElement[] {
    return getCheckedInputs(scope).flatMap(
        (input) => input.closest<HTMLElement>(ITEM_SELECTOR) ?? [],
    );
}

export function optionCosts(scope: HTMLElement): number {
    return checkedItems(scope).reduce(
        (sum, item) =>
            sum + (Number.parseFloat(item.dataset.minoPriceDelta ?? '0') || 0),
        0,
    );
}

export function chosenNames(scope: HTMLElement): string[] {
    return checkedItems(scope).flatMap(
        (item) => item.querySelector(NAME_SELECTOR)?.textContent?.trim() ?? [],
    );
}

function isAboveMost(group: HTMLElement): boolean {
    const most = Number.parseInt(group.dataset.minoMax ?? '0', 10);

    return most > 0 && getCheckedInputs(group).length > most;
}

function showError(group: HTMLFieldSetElement, error: string): void {
    const errorEl = group.querySelector<HTMLElement>(ERROR_SELECTOR);
    const textEl = group.querySelector<HTMLElement>(ERROR_TEXT_SELECTOR);
    if (errorEl && textEl) {
        errorEl.hidden = error === '';
        textEl.textContent = error;
    }
}

function refreshGroupState(group: HTMLFieldSetElement): boolean {
    const { error = '', valid } = validateGroup(group);
    showError(group, error);

    return valid;
}

export function firstInvalidGroup(
    scope: HTMLElement,
): HTMLFieldSetElement | null {
    return (
        getGroups(scope).filter((group) => !refreshGroupState(group))[0] ?? null
    );
}

export function showInvalidGroup(group: HTMLFieldSetElement): void {
    group.scrollIntoView({
        block: 'center',
        behavior: window.matchMedia(MOTION_QUERY).matches
            ? 'smooth'
            : 'instant',
    });
    group
        .querySelector<HTMLInputElement>(`${INPUT_SELECTOR}:not(:disabled)`)
        ?.focus({ preventScroll: true });
}

function handleChange(input: HTMLInputElement): void {
    const group = input.closest<HTMLFieldSetElement>(GROUP_SELECTOR);
    const root = input.closest<HTMLElement>(ROOT_SELECTOR);
    if (!group || !root) {
        return;
    }
    delete group.dataset.minoOptionLost;
    if (input.type === 'radio') {
        for (const other of group.querySelectorAll<HTMLInputElement>(
            INPUT_SELECTOR,
        )) {
            if (other !== input && other.type === 'radio') {
                other.checked = false;
            }
        }
    }
    if (input.type === 'checkbox' && input.checked && isAboveMost(group)) {
        const { error = '' } = validateGroup(group);
        input.checked = false;
        showError(group, error);

        return;
    }
    applyConditions(root);
    refreshGroupState(group);
    emit('mino:product-options:change', {});
}

function rememberPressed({ target }: Event): void {
    const input =
        target instanceof Element
            ? target
                  .closest(ITEM_SELECTOR)
                  ?.querySelector<HTMLInputElement>(INPUT_SELECTOR)
            : null;
    pressedChoice = input?.type === 'radio' && input.checked ? input : null;
}

function onKeydown(event: KeyboardEvent): void {
    const input = event.target;
    if (
        event.key === ' ' &&
        input instanceof HTMLInputElement &&
        input.matches(`${INPUT_SELECTOR}[type="radio"]:checked`)
    ) {
        event.preventDefault();
        releaseChoice(input);
    }
}

function releaseChoice(input: HTMLInputElement): void {
    const group = input.closest<HTMLElement>(GROUP_SELECTOR);
    if (group?.dataset.minoIsRequired === '0') {
        input.checked = false;
        input.dispatchEvent(new Event('change', { bubbles: true }));
    }
}

function labelMore(button: HTMLElement, opens: boolean): void {
    const label = button.querySelector('[data-mino-option-more-label]');
    button.setAttribute('aria-expanded', String(opens));
    if (label) {
        label.textContent =
            (opens
                ? button.dataset.minoLabelLess
                : button.dataset.minoLabelMore) ?? '';
    }
}

function toggleFolded(button: HTMLElement): void {
    const group = button.closest<HTMLElement>(GROUP_SELECTOR);
    const items = group?.querySelector<HTMLElement>('[data-mino-option-items]');
    if (!group || !items) {
        return;
    }
    const opens = button.getAttribute('aria-expanded') !== 'true';
    labelMore(button, opens);
    fold({
        box: items,
        opens,
        show: (visible) => group.classList.toggle(OPEN_CLASS, visible),
    });
}

function onClick({ target }: Event): void {
    if (!(target instanceof Element)) {
        return;
    }
    if (target instanceof HTMLInputElement && target === pressedChoice) {
        pressedChoice = null;
        releaseChoice(target);
    }
    const more = target.closest<HTMLElement>(MORE_SELECTOR);
    if (more) {
        toggleFolded(more);
    }
}

function init(): void {
    document.addEventListener('change', (event) => {
        const target = event.target as HTMLElement | null;
        const input = target?.closest<HTMLInputElement>(INPUT_SELECTOR);
        if (input) {
            handleChange(input);
        }
    });

    document.addEventListener('pointerdown', rememberPressed);
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('click', onClick);
}

export function prepareOptions(scope: ParentNode): void {
    for (const root of scope.querySelectorAll<HTMLElement>(ROOT_SELECTOR)) {
        markAllergenConflicts(root);
        settleGroups(root);
    }
}

function settleGroups(root: HTMLElement): void {
    for (const group of getGroups(root)) {
        autoSelectRequiredSingle(group);
    }
    applyConditions(root);
    for (const group of getGroups(root)) {
        refreshGroupState(group);
    }
}

function isAnyLost(group: HTMLElement, chosen: readonly string[]): boolean {
    const offered = new Set(
        [...group.querySelectorAll<HTMLInputElement>(INPUT_SELECTOR)]
            .filter((input) => !input.disabled)
            .map(({ value }) => value),
    );

    return chosen.some((slug) => !offered.has(slug));
}

function unfoldChosen(group: HTMLElement): void {
    const more = group.querySelector<HTMLElement>(MORE_SELECTOR);
    if (
        more &&
        checkedItems(group).some((item) =>
            item.classList.contains(FOLDED_CLASS),
        )
    ) {
        labelMore(more, true);
        group.classList.add(OPEN_CLASS);
    }
}

export function firstLostGroup(scope: ParentNode): HTMLFieldSetElement | null {
    return (
        [
            ...scope.querySelectorAll<HTMLFieldSetElement>(
                `${GROUP_SELECTOR}[data-mino-option-lost]`,
            ),
        ].find((group) => !group.disabled && !validateGroup(group).valid) ??
        null
    );
}

export function noteLostChoices(scope: ParentNode): void {
    for (const group of scope.querySelectorAll<HTMLElement>(
        `${GROUP_SELECTOR}[data-mino-option-lost]`,
    )) {
        group.dataset.minoOptionLost = LostChoice.Shown;
    }
}

export function fillChoices(scope: ParentNode, choices: Choices): void {
    for (const root of scope.querySelectorAll<HTMLElement>(ROOT_SELECTOR)) {
        for (const group of getGroups(root)) {
            const chosen = choices[group.dataset.minoOptionGroup ?? ''] ?? [];
            for (const input of group.querySelectorAll<HTMLInputElement>(
                INPUT_SELECTOR,
            )) {
                input.checked = !input.disabled && chosen.includes(input.value);
            }
            if (isAnyLost(group, chosen)) {
                group.dataset.minoOptionLost = LostChoice.Unseen;
            }
        }
        settleGroups(root);
        getGroups(root).forEach(unfoldChosen);
    }
}

function markAllergenConflicts(root: HTMLElement): void {
    const userAllergens = window.MinoData.userAllergenIds;
    if (!Array.isArray(userAllergens) || userAllergens.length === 0) {
        return;
    }

    const allergenNames = window.MinoData.allergenNames;

    for (const item of root.querySelectorAll<HTMLElement>(
        '[data-mino-option-allergens]',
    )) {
        const ids = (item.dataset.minoOptionAllergens ?? '')
            .split(',')
            .map((value) => Number.parseInt(value, 10))
            .filter((value) => !Number.isNaN(value));
        const conflictIds = ids.filter((id) => userAllergens.includes(id));
        const conflict = conflictIds.length > 0;

        const input = item.querySelector<HTMLInputElement>(INPUT_SELECTOR);
        const reason = item.querySelector<HTMLElement>(
            '[data-mino-option-allergen-reason]',
        );

        if (conflict) {
            const labels = conflictIds
                .map((id) => allergenNames[String(id)])
                .filter((name): name is string => Boolean(name));
            if (reason && labels.length > 0) {
                reason.textContent =
                    window.MinoData.i18n.optionAllergens.replace('%s', () =>
                        ALLERGENS.format(labels),
                    );
                reason.hidden = false;
            }
            if (input) {
                input.checked = false;
                input.disabled = true;
            }
        }
    }
}

function autoSelectRequiredSingle(group: HTMLFieldSetElement): void {
    if (group.disabled) {
        return;
    }
    if (group.dataset.minoSelectionType !== 'single') {
        return;
    }
    if (
        group.dataset.minoIsRequired !== '1' ||
        group.dataset.minoOptionLost !== undefined
    ) {
        return;
    }
    const inputs = Array.from(
        group.querySelectorAll<HTMLInputElement>(INPUT_SELECTOR),
    );
    if (inputs.some((input) => input.checked && !input.disabled)) {
        return;
    }
    const firstAvailable = inputs.find((input) => !input.disabled);
    if (firstAvailable) {
        firstAvailable.checked = true;
    }
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}
