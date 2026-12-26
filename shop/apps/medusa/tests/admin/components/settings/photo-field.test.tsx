import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ask, savedBody, showGroup } from './groups/show-group.tsx';

const LOGO = {
    address: 'https://example.test/logo.png',
    alternativeText: 'Verzonnen logo',
    id: '7',
};
const NAMELESS = { ...LOGO, alternativeText: '', id: '8' };

afterEach(() => {
    cleanup();
    ask.mockReset();
});

describe('choosing a photo', () => {
    it('takes one with a description from Payload', async () => {
        await showGroup(SettingGroup.Restaurant);
        const answer = ask.getMockImplementation();
        ask.mockImplementation(async (address: string, init?: RequestInit) =>
            address.startsWith('/admin/shop/photos')
                ? Response.json({
                      folders: [{ id: '1', name: 'Zaak', parentId: null }],
                      pages: 1,
                      photos: [
                          { ...LOGO, name: 'logo.png' },
                          { ...NAMELESS, name: 'leeg.png' },
                      ],
                  })
                : answer?.(address, init),
        );
        fireEvent.click(screen.getByRole('button', { name: 'photos.choose' }));
        const nameless = await screen.findByText('photos.needsText');
        expect(nameless.closest('button')?.disabled).toBe(true);
        fireEvent.click(screen.getByText('Verzonnen logo'));
        expect(await savedBody()).toMatchObject({ content: { photo: LOGO } });
    });
});
