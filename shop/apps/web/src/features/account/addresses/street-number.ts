const STREET_WITH_NUMBER =
    /^(.*\S)[\s,]+(\d{1,5}(?:\s*[-/]\s*\d+)?\s*[a-z]{0,4})$/i;
const NUMBER_WITH_ADDITION = /^(\d+)(?:\s*[-/]?\s*(\S.*))?$/;
const FILLED_IN = 'insertReplacementText';

export interface StreetAndNumber {
    readonly number: string;
    readonly street: string;
}

export interface NumberAndAddition {
    readonly addition: string;
    readonly number: string;
}

export function splitStreet({
    number,
    street,
}: StreetAndNumber): StreetAndNumber | null {
    const [, name, houseNumber] = STREET_WITH_NUMBER.exec(street.trim()) ?? [];
    const kept = number.trim();
    if (
        name === undefined ||
        houseNumber === undefined ||
        (kept !== '' && kept !== houseNumber)
    ) {
        return null;
    }
    return { number: houseNumber, street: name };
}

export function splitNumber(text: string): NumberAndAddition | null {
    const [, number, addition = ''] =
        NUMBER_WITH_ADDITION.exec(text.trim()) ?? [];
    return number === undefined ? null : { addition, number };
}

export function isTyped(event: Event): boolean {
    return (
        event instanceof InputEvent &&
        event.inputType !== '' &&
        event.inputType !== FILLED_IN
    );
}
