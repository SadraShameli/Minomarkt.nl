import { rest, MinoCache } from '~/scripts/utils';

type PostcodeResponse = {
    street: string;
    city: string;
    postcode: string;
    houseNumber: string;
};

const DEBOUNCE_MS = 350;

function isPostcodeResponse(raw: unknown): boolean {
    if (typeof raw !== 'object' || raw === null) {
        return false;
    }
    const record = raw as Record<string, unknown>;
    return typeof record.street === 'string' && typeof record.city === 'string';
}

const lookupCache = new MinoCache<PostcodeResponse>({
    namespace: 'postcode',
    storage: 'session',
    defaultTtlMs: 30 * 60 * 1000,
    validate: isPostcodeResponse,
});

function debounce<T extends (...args: never[]) => void>(fn: T, ms: number): T {
    let handle: number | undefined;
    return ((...args: never[]) => {
        if (handle !== undefined) {
            window.clearTimeout(handle);
        }
        handle = window.setTimeout(() => fn(...args), ms);
    }) as T;
}

function unlock(
    streetInput: HTMLInputElement,
    cityInput: HTMLInputElement,
): void {
    streetInput.removeAttribute('readonly');
    cityInput.removeAttribute('readonly');
}

function lookupKey(
    postcodeInput: HTMLInputElement,
    numberInput: HTMLInputElement,
): string {
    return `${postcodeInput.value.trim()}|${numberInput.value.trim()}`;
}

async function lookupAndFill(
    postcodeInput: HTMLInputElement,
    numberInput: HTMLInputElement,
    streetInput: HTMLInputElement,
    cityInput: HTMLInputElement,
): Promise<void> {
    const postcode = postcodeInput.value.trim();
    const number = numberInput.value.trim();

    if (!/^\d{4}\s*[A-Za-z]{2}$/.test(postcode) || number === '') {
        unlock(streetInput, cityInput);
        return;
    }

    const key = lookupKey(postcodeInput, numberInput);

    try {
        const result = await lookupCache.remember(key, () =>
            rest<PostcodeResponse>('postcode/lookup', {
                query: { postcode, number },
            }),
        );

        if (lookupKey(postcodeInput, numberInput) !== key) {
            return;
        }

        streetInput.value = result.street;
        cityInput.value = result.city;
        streetInput.setAttribute('readonly', 'true');
        cityInput.setAttribute('readonly', 'true');
    } catch {
        unlock(streetInput, cityInput);
    }
}

function init(): void {
    const postcodeInput =
        document.querySelector<HTMLInputElement>('#billing_postcode');
    const numberInput =
        document.querySelector<HTMLInputElement>('#billing_address_2');
    const streetInput =
        document.querySelector<HTMLInputElement>('#billing_address_1');
    const cityInput = document.querySelector<HTMLInputElement>('#billing_city');

    if (!postcodeInput || !numberInput || !streetInput || !cityInput) {
        return;
    }

    if (postcodeInput.dataset.minoPostcodeBound === 'true') {
        return;
    }
    postcodeInput.dataset.minoPostcodeBound = 'true';

    const handler = debounce(
        () => lookupAndFill(postcodeInput, numberInput, streetInput, cityInput),
        DEBOUNCE_MS,
    );

    postcodeInput.addEventListener('input', handler);
    numberInput.addEventListener('input', handler);
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}

document.addEventListener('updated_checkout', init);
