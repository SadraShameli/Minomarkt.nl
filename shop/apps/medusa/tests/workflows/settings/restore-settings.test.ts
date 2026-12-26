import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { withPhotoOfNow } from '../../../src/workflows/settings/restore-settings.ts';

const { readPhotoOfNow } = vi.hoisted(() => ({ readPhotoOfNow: vi.fn() }));

vi.mock('../../../src/workflows/content/ask-photos.ts', () => ({
    readPhotoOfNow,
}));
vi.mock('../../../src/workflows/settings/save-settings.ts', () => ({
    saveSettings: {},
}));

const OLD = {
    address: '/api/media/file/old.webp',
    alternativeText: 'Oud',
    id: '7',
};
const NOW = { ...OLD, address: '/api/media/file/now.webp' };

beforeEach(() => {
    readPhotoOfNow.mockReset().mockResolvedValue(NOW);
});

describe('an earlier version with a photo', () => {
    it.each([
        [SettingGroup.Company, 'logo'],
        [SettingGroup.Restaurant, 'photo'],
    ])('of %s gets the file of now', async (group, field) => {
        expect(
            await withPhotoOfNow(group, { [field]: OLD, other: 'stays' }),
        ).toEqual({ [field]: NOW, other: 'stays' });
        expect(readPhotoOfNow).toHaveBeenCalledWith('7');
    });

    it('loses a photo that is gone', async () => {
        readPhotoOfNow.mockResolvedValue(null);
        expect(
            await withPhotoOfNow(SettingGroup.Company, { logo: OLD }),
        ).toEqual({ logo: null });
    });

    it('is not restored when the site does not answer', async () => {
        readPhotoOfNow.mockRejectedValue(new Error('no answer'));
        await expect(
            withPhotoOfNow(SettingGroup.Company, { logo: OLD }),
        ).rejects.toThrow('no answer');
    });

    it('asks nothing without a photo or for another group', async () => {
        await withPhotoOfNow(SettingGroup.Company, { logo: null });
        await withPhotoOfNow(SettingGroup.Points, { logo: OLD });
        expect(readPhotoOfNow).not.toHaveBeenCalled();
    });
});
