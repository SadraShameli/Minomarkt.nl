import { emit } from '~/scripts/utils';

type SelectionType = 'single' | 'multi';

type GroupValidation = {
    valid: boolean;
    error?: string;
};

const ROOT_SELECTOR = '[data-mino-product-options]';
const priceOriginals = new WeakMap<HTMLElement, string>();
const GROUP_SELECTOR = '[data-mino-option-group]';
const INPUT_SELECTOR = '[data-mino-option-input]';
const ERROR_SELECTOR = '[data-mino-option-error]';
const ATC_SELECTOR =
    '[data-mino-add-to-cart], button[name="add-to-cart"], button[type="submit"]';

function formatCurrency(value: number): string {
    const { currency } = window.MinoData;
    const formatted = value
        .toFixed(currency.decimals)
        .replace('.', currency.decimalSep);
    return currency.position === 'left'
        ? `${currency.symbol}${formatted}`
        : `${formatted}${currency.symbol}`;
}

export function getGroups(root: HTMLElement): HTMLFieldSetElement[] {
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

export function validateGroup(group: HTMLElement): GroupValidation {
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
        group
            .querySelector('.mino-product-options__label')
            ?.textContent?.trim() ?? '';

    if (isRequired && checked.length === 0) {
        return { valid: false, error: `Maak een keuze voor: ${label}` };
    }

    const effectiveMin = Math.max(isRequired ? 1 : 0, min);
    if (checked.length > 0 && checked.length < effectiveMin) {
        return {
            valid: false,
            error: `Selecteer minimaal ${effectiveMin} optie(s) voor: ${label}`,
        };
    }

    if (max > 0 && checked.length > max) {
        return {
            valid: false,
            error: `Selecteer maximaal ${max} optie(s) voor: ${label}`,
        };
    }

    if (selectionType === 'single' && checked.length > 1) {
        return {
            valid: false,
            error: `Slechts één keuze toegestaan: ${label}`,
        };
    }

    return { valid: true };
}

function sumDeltas(root: HTMLElement): number {
    let sum = 0;
    for (const input of root.querySelectorAll<HTMLInputElement>(
        INPUT_SELECTOR,
    )) {
        if (!isActiveInput(input)) {
            continue;
        }
        const item = input.closest<HTMLElement>('[data-mino-price-delta]');
        if (!item) {
            continue;
        }
        sum += Number.parseFloat(item.dataset.minoPriceDelta ?? '0') || 0;
    }
    return sum;
}

function updatePriceDisplay(root: HTMLElement): void {
    const basePrice = Number.parseFloat(root.dataset.minoBasePrice ?? '0') || 0;
    const delta = sumDeltas(root);
    const total = basePrice + delta;
    const display = root
        .closest<HTMLElement>(
            '.product, .mino-product-detail-header, .mino-quick-view__details',
        )
        ?.querySelector<HTMLElement>('[data-mino-option-total-price]');
    if (display) {
        if (!priceOriginals.has(display)) {
            priceOriginals.set(display, display.innerHTML);
        }
        if (delta === 0) {
            display.innerHTML = priceOriginals.get(display)!;
        } else {
            display.textContent = formatCurrency(total);
        }
    }
    emit('mino:product-options:change', { total, basePrice, delta });
}

function refreshGroupState(group: HTMLFieldSetElement): void {
    const result = validateGroup(group);
    const errorEl = group.querySelector<HTMLElement>(ERROR_SELECTOR);
    if (errorEl) {
        if (result.valid) {
            errorEl.hidden = true;
            errorEl.textContent = '';
        } else {
            errorEl.hidden = false;
            errorEl.textContent = result.error ?? '';
        }
    }
}

function syncAtcButton(root: HTMLElement): void {
    const form = root.closest<HTMLFormElement>('form');
    if (!form) {
        return;
    }
    const allValid = getGroups(root).every((g) => validateGroup(g).valid);
    const button = form.querySelector<HTMLButtonElement>(ATC_SELECTOR);
    if (button) {
        button.toggleAttribute('disabled', !allValid);
        button.setAttribute('aria-disabled', allValid ? 'false' : 'true');
    }
}

function handleChange(input: HTMLInputElement): void {
    const group = input.closest<HTMLFieldSetElement>(GROUP_SELECTOR);
    const root = input.closest<HTMLElement>(ROOT_SELECTOR);
    if (!group || !root) {
        return;
    }
    if (input.type === 'radio') {
        for (const other of group.querySelectorAll<HTMLInputElement>(
            INPUT_SELECTOR,
        )) {
            if (other !== input && other.type === 'radio') {
                other.checked = false;
            }
        }
    }
    applyConditions(root);
    refreshGroupState(group);
    updatePriceDisplay(root);
    syncAtcButton(root);
}

function init(): void {
    document.addEventListener('change', (event) => {
        const target = event.target as HTMLElement | null;
        const input = target?.closest<HTMLInputElement>(INPUT_SELECTOR);
        if (input) {
            handleChange(input);
        }
    });

    document.addEventListener('submit', (event) => {
        const form = event.target as HTMLFormElement | null;
        const root = form?.querySelector<HTMLElement>(ROOT_SELECTOR);
        if (!form || !root) {
            return;
        }
        const groups = getGroups(root);
        const errors: string[] = [];
        for (const group of groups) {
            const result = validateGroup(group);
            refreshGroupState(group);
            if (!result.valid && result.error) {
                errors.push(result.error);
            }
        }
        if (errors.length > 0) {
            event.preventDefault();
            event.stopImmediatePropagation();
            emit('mino:toast', { type: 'error', message: errors[0] ?? '' });
        }
    });

    initRoots(document);

    document.addEventListener('shown.bs.modal', (event) => {
        const target = event.target as HTMLElement | null;
        if (target) {
            initRoots(target);
        }
    });
}

function initRoots(scope: ParentNode): void {
    for (const root of scope.querySelectorAll<HTMLElement>(ROOT_SELECTOR)) {
        markAllergenConflicts(root);
        for (const group of getGroups(root)) {
            autoSelectRequiredSingle(group);
        }
        applyConditions(root);
        for (const group of getGroups(root)) {
            refreshGroupState(group);
        }
        updatePriceDisplay(root);
        syncAtcButton(root);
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

        item.classList.toggle(
            'mino-product-options__item--allergen-conflict',
            conflict,
        );

        const input = item.querySelector<HTMLInputElement>(INPUT_SELECTOR);
        const reason = item.querySelector<HTMLElement>(
            '[data-mino-option-allergen-reason]',
        );

        if (conflict) {
            const labels = conflictIds
                .map((id) => allergenNames[String(id)])
                .filter((name): name is string => Boolean(name));
            if (reason && labels.length > 0) {
                reason.textContent = `Bevat ${labels.join(', ')}`;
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
    if (group.dataset.minoIsRequired !== '1') {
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
