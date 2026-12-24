enum AddressSelector {
    Street = 'input[autocomplete="address-line1"]',
    Number = 'input[autocomplete="address-line2"]',
}

const STREET_WITH_NUMBER =
    /^(.*\S)[\s,]+(\d{1,5}(?:\s*[-/]\s*\d+)?\s*[a-z]{0,4})$/i;

function isTyped(event: Event): boolean {
    return (
        event instanceof InputEvent &&
        event.inputType !== '' &&
        event.inputType !== 'insertReplacementText'
    );
}

function splitStreet(street: HTMLInputElement, number: HTMLInputElement): void {
    const [, name, houseNumber] =
        STREET_WITH_NUMBER.exec(street.value.trim()) ?? [];
    if (
        name === undefined ||
        houseNumber === undefined ||
        (number.value.trim() !== '' && number.value.trim() !== houseNumber)
    ) {
        return;
    }

    street.value = name;
    number.value = houseNumber;
    number.dispatchEvent(new Event('input', { bubbles: true }));
}

export function initStreetNumbers(root: ParentNode): void {
    for (const street of root.querySelectorAll<HTMLInputElement>(
        AddressSelector.Street,
    )) {
        const number = street.form?.querySelector<HTMLInputElement>(
            AddressSelector.Number,
        );
        if (number) {
            street.addEventListener('input', (event) => {
                if (!isTyped(event)) {
                    window.setTimeout(() => splitStreet(street, number));
                }
            });
        }
    }
}
