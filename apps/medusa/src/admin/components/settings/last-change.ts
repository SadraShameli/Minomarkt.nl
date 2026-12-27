import type { SettingVersion } from './read-settings.ts';

export function lastChangeOf(
    versions: readonly SettingVersion[],
    isOn: (version: SettingVersion) => boolean,
): SettingVersion | null {
    const [newest] = versions;
    if (!newest) {
        return null;
    }
    const other = versions.findIndex(
        (version) => isOn(version) !== isOn(newest),
    );
    return (other === -1 ? versions.at(-1) : versions[other - 1]) ?? null;
}
