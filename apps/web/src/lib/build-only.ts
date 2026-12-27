export const BUILD_ONLY = '-';

export function buildOnlyLocale(): { locale: string }[] {
    return [{ locale: BUILD_ONLY }];
}
