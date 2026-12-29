import { FormKind } from '@minomarkt/shared/values/requests';

export const HumanAction = {
    ...FormKind,
    PasswordLink: 'password-link',
    Review: 'review',
    SignIn: 'sign-in',
    StockAlert: 'stock-alert',
} as const;

export type HumanAction = (typeof HumanAction)[keyof typeof HumanAction];
