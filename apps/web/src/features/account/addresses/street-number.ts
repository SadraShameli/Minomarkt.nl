const STREET_WITH_NUMBER =
    /^(.*[^\s,])[\s,]+(\d{1,5}(?:\s*[-/]\s*\d+)?\s*[a-z]{0,4})$/i;
const NUMBER_WITH_ADDITION = /^(\d{1,5})[\s/-]*(.*)$/;
const FILLED_IN_BY_BROWSER = 'insertReplacementText';

export interface StreetAndNumber {
    readonly number: string;
    readonly street: string;
}

export interface NumberParts {
    readonly addition: string;
    readonly number: string;
}

export function isTyped(event: Event): boolean {
    return (
        event instanceof InputEvent &&
        event.inputType !== '' &&
        event.inputType !== FILLED_IN_BY_BROWSER
    );
}

export function splitStreet({
    number,
    street,
}: StreetAndNumber): StreetAndNumber | null {
    const [, name, found] = STREET_WITH_NUMBER.exec(street.trim()) ?? [];
    const known = number.trim();
    return name === undefined ||
        found === undefined ||
        (known !== '' && known !== found)
        ? null
        : { number: found, street: name };
}

export function splitNumber(typed: string): NumberParts | null {
    const [, number, addition = ''] =
        NUMBER_WITH_ADDITION.exec(typed.trim()) ?? [];
    return number === undefined ? null : { addition, number };
}
