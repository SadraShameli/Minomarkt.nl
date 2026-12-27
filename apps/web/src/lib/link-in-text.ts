export const LINK_IN_TEXT = /<a href="(\/[^"]*)">([^<]*)<\/a>/;

export function withoutLinks(text: string): string {
    return text.replaceAll(new RegExp(LINK_IN_TEXT, 'g'), '$2');
}
