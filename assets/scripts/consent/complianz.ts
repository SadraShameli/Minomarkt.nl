import { statisticsRefused } from '~/scripts/utils';

export interface ConsentChoice {
    readonly statistics: boolean;
    readonly marketing: boolean;
}

enum Category {
    Functional = 'functional',
    Preferences = 'preferences',
    Statistics = 'statistics',
    Marketing = 'marketing',
}

const ALLOWED = 'allow';
const DISMISSED = 'dismissed';
const OPT_IN_CLASS = 'cmplz-optin';
const READY_EVENT = 'cmplz_cookie_warning_loaded';
const PLUGIN = '[data-mino-consent-plugin]';
const ACCEPT = '.cmplz-accept';
const REFUSE = '.cmplz-deny';
const SAVE = '.cmplz-save-preferences';

function isAllowed(category: Category): boolean {
    return window.cmplz_get_cookie?.(category) === ALLOWED;
}

function pluginPart<T extends HTMLElement>(
    root: HTMLElement,
    selector: string,
): T {
    const element = root.querySelector<T>(`${PLUGIN} ${selector}`);
    if (!element) {
        throw new Error(`The cookie notice misses "${selector}".`);
    }

    return element;
}

export function whenConsentIsAsked(run: () => void): void {
    const isAsked = (): boolean =>
        document.body.classList.contains(OPT_IN_CLASS);
    if (isAsked()) {
        run();
    } else {
        document.addEventListener(
            READY_EVENT,
            () => {
                if (isAsked()) {
                    run();
                }
            },
            { once: true },
        );
    }
}

export function isUndecided(): boolean {
    return (
        window.cmplz_get_banner_status?.() !== DISMISSED &&
        window.cmplz_is_speedbot?.() !== true
    );
}

export function currentChoice(): ConsentChoice {
    return {
        statistics: !statisticsRefused(),
        marketing: isAllowed(Category.Marketing),
    };
}

export function acceptAll(root: HTMLElement): void {
    pluginPart(root, ACCEPT).click();
}

export function refuseAll(root: HTMLElement): void {
    pluginPart(root, REFUSE).click();
}

export function saveChoice(root: HTMLElement, choice: ConsentChoice): void {
    const consents: Record<Category, boolean> = {
        [Category.Functional]: true,
        [Category.Preferences]: isAllowed(Category.Preferences),
        [Category.Statistics]: choice.statistics,
        [Category.Marketing]: choice.marketing,
    };
    for (const category of Object.values(Category)) {
        pluginPart<HTMLInputElement>(root, `.cmplz-${category}`).checked =
            consents[category];
    }
    pluginPart(root, SAVE).click();
}

export function onChoiceSaved(run: () => void): void {
    document.addEventListener('cmplz_banner_status', ({ detail }) => {
        if (detail === DISMISSED) {
            run();
        }
    });
}
