type AddressPart = 'minoFirstName' | 'minoLastName' | 'minoPhone';

const FIELDS: Readonly<Record<AddressPart, string>> = {
    minoFirstName: 'billing_first_name',
    minoLastName: 'billing_last_name',
    minoPhone: 'billing_phone',
};

export function bindSavedAddresses(addresses: HTMLElement): void {
    addresses.addEventListener('change', ({ target }) => {
        if (!(target instanceof HTMLInputElement)) {
            return;
        }

        for (const [part, id] of Object.entries(FIELDS)) {
            const field = document.getElementById(id);
            if (field instanceof HTMLInputElement) {
                field.value = target.dataset[part] ?? '';
                field.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }
    });
}
