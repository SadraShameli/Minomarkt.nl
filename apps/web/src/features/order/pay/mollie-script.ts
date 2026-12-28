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
let current: { name: string; form: CardForm } | null = null;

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
    const isPhone = window.matchMedia(PHONE).matches;
    const base = {
        color: COLORS['primary-950'],
        fontSize: isPhone ? '16px' : '18px',
        fontWeight: '500',
        lineHeight: isPhone ? '48px' : '56px',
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
        for (const { component, field } of components) {
            component.addEventListener('change', ({ error, touched }) => {
                listener?.({
                    fault: error || null,
                    field,
                    isTouched: touched === true,
                });
            });
        }
        isListening = true;
    }

    return {
        askToken: async () => {
            let timer: number | undefined;
            const timeout = new Promise<never>((_resolve, reject) => {
                timer = window.setTimeout(() => {
                    reject(new Error('Mollie did not answer the card form'));
                }, LONGEST_WAIT_MS);
            });
            try {
                const { error, token } = await Promise.race([
                    mollie.createToken(),
                    timeout,
                ]);
                return token
                    ? { fault: null, token }
                    : { fault: error?.message || null, token: null };
            } finally {
                window.clearTimeout(timer);
            }
        },
        mount: (places, onChange) => {
            const mounted: MollieComponent[] = [];
            const leave = () => {
                listener = null;
                for (const component of mounted) {
                    component.unmount();
                }
            };
            try {
                for (const { component, field } of components) {
                    component.mount(places[field]);
                    mounted.push(component);
                }
                listener = onChange;
                listenOnce();
                return leave;
            } catch (error) {
                current = null;
                leave();
                throw error;
            }
        },
    };
}

export async function openCardForm(
    { profileId, testMode }: CardSettings,
    locale: Locale,
): Promise<CardForm> {
    script ??= addScript();
    const makeMollie = await script;
    const language = mollieLocale(locale);
    const name = `${profileId}:${testMode}:${language}`;
    if (current?.name === name) {
        return current.form;
    }
    current = null;
    const form = makeForm(
        makeMollie(profileId, {
            locale: language,
            testmode: testMode,
        }),
    );
    current = { name, form };
    return form;
}
