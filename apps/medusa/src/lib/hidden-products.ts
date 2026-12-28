export const PACKAGE_TYPE = 'pakket';

export const HiddenProduct = {
    Choices: 'keuzes',
    Deposit: 'statiegeld',
} as const;

export type HiddenProduct = (typeof HiddenProduct)[keyof typeof HiddenProduct];
