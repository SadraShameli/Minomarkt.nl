export const COLORS = {
    'primary-50': '#fbf6f1',
    'primary-100': '#f5ebdf',
    'primary-200': '#ead3be',
    'primary-300': '#dcb495',
    'primary-400': '#cd906a',
    'primary-500': '#c3764e',
    'primary-600': '#b56141',
    'primary-700': '#964d38',
    'primary-800': '#793f33',
    'primary-900': '#63352b',
    'primary-950': '#351a15',
    'white': '#ffffff',
    'dark-50': '#e9e9e9',
    'dark-100': '#bbbbbb',
    'dark-300': '#7a7a7a',
    'dark-450': '#454545',
    'black': '#000000',
    'system-success-100': '#effdf7',
    'system-success-900': '#27c281',
    'system-warning-100': '#facc15',
    'system-warning-950': '#92400e',
} as const;

export type ColorName = keyof typeof COLORS;

export function colorsAsTheme(): string {
    const lines = Object.entries(COLORS).map(
        ([name, value]) => `    --color-${name}: ${value};\n`,
    );
    return `@theme static {\n    --color-*: initial;\n${lines.join('')}}\n`;
}
