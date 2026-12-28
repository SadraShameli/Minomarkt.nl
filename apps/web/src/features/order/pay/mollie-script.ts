import { mollieLocale } from '@minomarkt/shared/mollie-locale';
import type { Locale } from '@minomarkt/shared/values/locale';
import { COLORS } from '@minomarkt/theme/colors';

export const CardField = {
    Holder: 'cardHolder',
    Number: 'cardNumber',
    ExpiryDate: 'expiryDate',
    Code: 'verificationCode',
} as const;

export type CardField = (typeof CardField)[keyof typeof CardField];

export interface CardSettings {
    readonly profileId: string;
    readonly testMode: boolean;
}

export type CardToken =
    | { readonly fault: string | null; readonly token: null }
    | { readonly fault: null; readonly token: string };

export interface CardFieldChange {
    readonly fault: string | null;
    readonly field: CardField;
    readonly isTouched: boolean;
}

export interface CardForm {
    readonly askToken: () => Promise<CardToken>;
    readonly mount: (
        places: Readonly<Record<CardField, HTMLElement>>,
        onChange: (change: CardFieldChange) => void,
    ) => () => void;
}

interface MollieChange {
    readonly error?: string;
    readonly touched?: boolean;
}

interface MollieComponent {
    readonly addEventListener: (
        event: 'change',
        listener: (change: MollieChange) => void,
    ) => void;
    readonly mount: (place: HTMLElement) => void;
    readonly unmount: () => void;
}

interface MollieObject {
    readonly createComponent: (
        type: CardField,
        options: { readonly styles: object },
    ) => MollieComponent;
    readonly createToken: () => Promise<{
        readonly error?: { readonly message?: string };
        readonly token?: string;
    }>;
}

type MakeMollie = (
    profileId: string,
    options: { readonly locale: string; readonly testmode: boolean },
) => MollieObject;

declare global {
    interface Window {
        Mollie?: MakeMollie;
    }
}

const SCRIPT = 'https://js.mollie.com/v1/mollie.js';
const LONGEST_WAIT_MS = 10_000;
const PHONE = '(width < 801px)';

let script: Promise<MakeMollie> | null = null;
const forms = new Map<string, CardForm>();

function addScript(): Promise<MakeMollie> {
    return new Promise((resolve, reject) => {
        const element = document.createElement('script');
        const fail = (): void => {
            window.clearTimeout(timer);
            element.remove();
            script = null;
            reject(new Error('The script of Mollie did not load'));
        };
        const timer = window.setTimeout(fail, LONGEST_WAIT_MS);
        element.addEventListener('error', fail, { once: true });
        element.addEventListener(
            'load',
            () => {
                if (window.Mollie === undefined) {
                    fail();
                    return;
                }
                window.clearTimeout(timer);
                resolve(window.Mollie);
            },
            { once: true },
        );
        element.async = true;
        element.src = SCRIPT;
        document.head.append(element);
    });
}

function letters(): object {
    const base = {
        color: COLORS['primary-950'],
        fontSize: window.matchMedia(PHONE).matches ? '16px' : '18px',
        fontWeight: '500',
        '::placeholder': { color: 'transparent' },
    };
    return {
        base,
        invalid: { color: base.color },
        valid: { color: base.color },
    };
}

function makeForm(mollie: MollieObject): CardForm {
    let listener: ((change: CardFieldChange) => void) | null = null;
    let isListening = false;
    const styles = letters();
    const components = Object.values(CardField).map((field) => ({
        component: mollie.createComponent(field, { styles }),
        field,
    }));

    function listenOnce(): void {
        if (isListening) {
            return;
        }
        isListening = true;
        for (const { component, field } of components) {
            component.addEventListener('change', ({ error, touched }) => {
                listener?.({
                    fault: error || null,
                    field,
                    isTouched: touched === true,
                });
            });
        }
    }

    return {
        askToken: async () => {
            const { error, token } = await mollie.createToken();
            return token
                ? { fault: null, token }
                : { fault: error?.message || null, token: null };
        },
        mount: (places, onChange) => {
            listener = onChange;
            for (const { component, field } of components) {
                component.mount(places[field]);
            }
            listenOnce();
            return () => {
                listener = null;
                for (const { component } of components) {
                    component.unmount();
                }
            };
        },
    };
}

export async function openCardForm(
    { profileId, testMode }: CardSettings,
    locale: Locale,
): Promise<CardForm> {
    script ??= addScript();
    const makeMollie = await script;
    const name = `${profileId}:${testMode}:${locale}`;
    const known = forms.get(name);
    if (known !== undefined) {
        return known;
    }
    const form = makeForm(
        makeMollie(profileId, {
            locale: mollieLocale(locale),
            testmode: testMode,
        }),
    );
    forms.set(name, form);
    return form;
}
