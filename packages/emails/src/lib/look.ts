export const Look = {
    Light: 'licht',
    Dark: 'donker',
} as const;

export type Look = (typeof Look)[keyof typeof Look];

export function mailInLook(html: string, look: Look): string {
    const matches = '(min-width:0)';
    const never = '(max-width:0)';
    const [dark, light] =
        look === Look.Dark ? [matches, never] : [never, matches];
    const base = '<base target="_blank">';
    const scheme = look === Look.Dark ? 'dark' : 'light';
    const shown = html
        .replaceAll(/\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi, () => dark)
        .replaceAll(
            /\(\s*prefers-color-scheme\s*:\s*light\s*\)/gi,
            () => light,
        );
    const extra = `${base}<style>:root{color-scheme:${scheme}!important}</style>`;
    return /<head[\s>]/i.test(shown)
        ? shown.replace(/<head(?:\s[^>]*)?>/i, (head) => `${head}${extra}`)
        : `${extra}${shown}`;
}
