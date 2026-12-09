const container = document.querySelector<HTMLElement>(
    '[data-mino-checkout-addr]',
);
if (container) {
    const radios = container.querySelectorAll<HTMLInputElement>(
        'input[name="mino_saved_address"]',
    );

    const FIELD_MAP: Array<[string, string]> = [
        ['firstName', 'billing_first_name'],
        ['lastName', 'billing_last_name'],
        ['company', 'billing_company'],
        ['addressLine', 'billing_address_1'],
        ['housenr', 'billing_address_2'],
        ['city', 'billing_city'],
        ['postcode', 'billing_postcode'],
        ['phone', 'billing_phone'],
    ];

    function setField(id: string, value: string): void {
        const el = document.getElementById(id) as HTMLInputElement | null;
        if (!el) return;
        el.value = value;
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function applyAddress(radio: HTMLInputElement): void {
        FIELD_MAP.forEach(([dataKey, fieldId]) => {
            setField(fieldId, radio.dataset[dataKey] ?? '');
        });
    }

    function clearAddress(): void {
        FIELD_MAP.forEach(([, fieldId]) => setField(fieldId, ''));
    }

    function syncSelected(active: HTMLInputElement): void {
        if (!container) {
            return;
        }
        container
            .querySelectorAll<HTMLElement>('.mino-checkout-addr__item')
            .forEach((item) => {
                const radio = item.querySelector<HTMLInputElement>('input');
                item.classList.toggle('is-selected', radio === active);
            });
    }

    radios.forEach((radio) => {
        radio.addEventListener('change', () => {
            if (radio.value) {
                applyAddress(radio);
            } else {
                clearAddress();
            }
            syncSelected(radio);
        });
    });
}
