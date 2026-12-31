export const ShopMode = {
    Local: 'local',
    Test: 'test',
    Live: 'live',
} as const;

export type ShopMode = (typeof ShopMode)[keyof typeof ShopMode];

export const OutsideService = {
    Mollie: 'mollie',
    Mail: 'mail',
    Sms: 'sms',
    Telegram: 'telegram',
    Google: 'google',
    Brevo: 'brevo',
    MerchantCenter: 'merchant-center',
    Statistics: 'statistics',
    Algolia: 'algolia',
    SearchEngines: 'search-engines',
    KeyCheck: 'key-check',
    GoogleSignIn: 'google-sign-in',
    AddressLookup: 'address-lookup',
    ErrorReports: 'error-reports',
    HumanCheck: 'human-check',
} as const;

export type OutsideService =
    (typeof OutsideService)[keyof typeof OutsideService];

const Permission = {
    Never: 'never',
    Always: 'always',
    TestKey: 'test-key',
    TestReceiver: 'test-receiver',
    TestIndex: 'test-index',
    OwnComputer: 'own-computer',
} as const;

type Permission = (typeof Permission)[keyof typeof Permission];

export const LIVE_KEY_PREFIX = 'live_';
export const TEST_KEY_PREFIX = 'test_';
const SHOP_AT_ALGOLIA = 'minomarkt';
const OWN_COMPUTER: ReadonlySet<string> = new Set(['127.0.0.1', 'localhost']);

const PERMISSIONS: Readonly<
    Record<OutsideService, Readonly<Record<ShopMode, Permission>>>
> = {
    mollie: {
        local: Permission.Never,
        test: Permission.TestKey,
        live: Permission.Always,
    },
    mail: {
        local: Permission.Never,
        test: Permission.TestReceiver,
        live: Permission.Always,
    },
    sms: {
        local: Permission.Never,
        test: Permission.TestReceiver,
        live: Permission.Always,
    },
    telegram: {
        local: Permission.Never,
        test: Permission.TestReceiver,
        live: Permission.Always,
    },
    google: {
        local: Permission.Never,
        test: Permission.Never,
        live: Permission.Always,
    },
    brevo: {
        local: Permission.Never,
        test: Permission.Never,
        live: Permission.Always,
    },
    'merchant-center': {
        local: Permission.Never,
        test: Permission.Never,
        live: Permission.Always,
    },
    statistics: {
        local: Permission.Never,
        test: Permission.Never,
        live: Permission.Always,
    },
    algolia: {
        local: Permission.Never,
        test: Permission.TestIndex,
        live: Permission.Always,
    },
    'search-engines': {
        local: Permission.Never,
        test: Permission.Never,
        live: Permission.Always,
    },
    'key-check': {
        local: Permission.Never,
        test: Permission.Always,
        live: Permission.Always,
    },
    'google-sign-in': {
        local: Permission.Never,
        test: Permission.Always,
        live: Permission.Always,
    },
    'address-lookup': {
        local: Permission.Never,
        test: Permission.Always,
        live: Permission.Always,
    },
    'human-check': {
        local: Permission.Never,
        test: Permission.Always,
        live: Permission.Always,
    },
    'error-reports': {
        local: Permission.OwnComputer,
        test: Permission.Never,
        live: Permission.Always,
    },
};

export function readMode(): ShopMode {
    const { SHOP_MODE: value = '' } = process.env;
    if (value === '') {
        return ShopMode.Test;
    }
    const known = Object.values(ShopMode).find((mode) => mode === value);
    if (known === undefined) {
        throw new Error('SHOP_MODE must be local, test or live.');
    }
    return known;
}

export function searchPrefix(mode: ShopMode): string {
    return `${SHOP_AT_ALGOLIA}_${mode}`;
}

function isTestReceiver(receiver: string): boolean {
    const wanted = receiver.trim().toLowerCase();
    return (process.env.TEST_RECEIVERS ?? '')
        .split(',')
        .map((entry) => entry.trim().toLowerCase())
        .some((entry) => entry !== '' && entry === wanted);
}

export function isOwnComputer(receiver: string): boolean {
    return (
        URL.canParse(receiver) && OWN_COMPUTER.has(new URL(receiver).hostname)
    );
}

export function mayLeave(service: OutsideService, receiver = ''): boolean {
    const permission = PERMISSIONS[service][readMode()];
    switch (permission) {
        case Permission.Never: {
            return false;
        }
        case Permission.Always: {
            return true;
        }
        case Permission.TestKey: {
            return receiver.startsWith(TEST_KEY_PREFIX);
        }
        case Permission.TestReceiver: {
            return isTestReceiver(receiver);
        }
        case Permission.TestIndex: {
            return receiver.startsWith(`${searchPrefix(ShopMode.Test)}_`);
        }
        case Permission.OwnComputer: {
            return isOwnComputer(receiver);
        }
    }
}
