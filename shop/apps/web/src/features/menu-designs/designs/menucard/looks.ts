export const CARD =
    'flex [--kit-item-meta-leading:1.2] [--kit-item-meta-size:10.5px] [--kit-item-padding:2px] [--kit-item-price-gap:4px] [--kit-scale:0.43] [--kit-title-color:var(--kit-ink)] [--kit-title-size:18px]';

export const LABEL = 'text-[12px] font-bold text-kit-heading';

export const QUIET = 'text-[12px] leading-[1.35] font-medium text-kit-quiet';

export const STRONG =
    'text-[13px] leading-[1.3] font-semibold text-kit-ink';

const DOT = ' · ';

export function withDots(parts: readonly string[]): string {
    return parts.filter((part) => part !== '').join(DOT);
}
