import { showWithShop } from '@minomarkt/medusa/tests/admin/components/coupons/show';
import type { NamedPhoto } from '@minomarkt/shared/shapes/photos';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DishChoice } from '~/admin/components/catalogue/dish-choice';
import {
    PhotoChoice,
    toChosenPhoto,
} from '~/admin/components/catalogue/photo-choice';
import { TermChoice } from '~/admin/components/catalogue/term-choice';

interface ComboboxDouble {
    readonly onChange: (value: unknown) => void;
    readonly options: readonly { label: string; value: string }[];
    readonly value: string | string[];
}

const combobox = vi.hoisted(() => {
    const shown: { props: unknown } = { props: null };
    return shown;
});

vi.mock('@medusajs/dashboard/components', () => ({
    Combobox: (props: unknown) => {
        combobox.props = props;
        return null;
    },
}));

function shownBox(): ComboboxDouble {
    return combobox.props as ComboboxDouble;
}

const dish = {
    address: 'soep',
    isHidden: false,
    photoAddress: null,
    position: 0,
    status: 'published',
};

const term = {
    address: 'melk',
    choiceCount: 0,
    description: null,
    dishCount: 0,
    position: 0,
};

const photo: NamedPhoto = {
    address: '/api/media/file/soep.jpg',
    alternativeText: 'Verzonnen soep',
    height: 600,
    id: '7',
    name: 'soep.jpg',
    width: 800,
};

const onChange = vi.fn();

beforeEach(() => {
    onChange.mockReset();
    combobox.props = null;
});

describe('choosing dishes', () => {
    it('offers every other dish once', async () => {
        showWithShop(
            <DishChoice
                dishIds={['two']}
                label="Extra's"
                onChange={onChange}
                withoutId="one"
            />,
            () => ({
                dishes: ['one', 'two', 'three'].map((id) => ({
                    ...dish,
                    id,
                    name: `Gerecht ${id}`,
                })),
            }),
        );
        expect(await screen.findByText('Gerecht two')).toBeDefined();
        expect(shownBox().options).toEqual([
            { label: 'Gerecht three', value: 'three' },
        ]);
        shownBox().onChange('three');
        expect(onChange).toHaveBeenCalledWith(['two', 'three']);
    });
});

describe('choosing terms', () => {
    it('changes one kind and leaves the others', async () => {
        showWithShop(
            <TermChoice
                control={{
                    'aria-describedby': undefined,
                    'aria-invalid': false,
                    id: 'terms',
                }}
                kind={TermKind.Allergen}
                onChange={onChange}
                termIds={['milk', 'vegan']}
            />,
            () => ({
                terms: [
                    { ...term, id: 'milk', kind: 'allergen', name: 'Melk' },
                    { ...term, id: 'nuts', kind: 'allergen', name: 'Noten' },
                    { ...term, id: 'vegan', kind: 'diet', name: 'Vegan' },
                ],
            }),
        );
        await waitFor(() => expect(shownBox().options).toHaveLength(2));
        expect(shownBox().value).toEqual(['milk']);
        shownBox().onChange(['nuts']);
        expect(onChange).toHaveBeenCalledWith(['vegan', 'nuts']);
    });
});

describe('choosing photos', () => {
    function show(photos: Parameters<typeof PhotoChoice>[0]['photos']) {
        return showWithShop(
            <PhotoChoice onChange={onChange} photos={photos} />,
            (address: string) =>
                address.startsWith('/admin/shop/photos')
                    ? { folders: [], pages: 1, photos: [photo] }
                    : {},
        );
    }

    it('keeps size and description of a chosen photo', async () => {
        show([]);
        fireEvent.click(screen.getByRole('button', { name: 'photos.choose' }));
        fireEvent.click(await screen.findByText('Verzonnen soep'));
        expect(onChange).toHaveBeenCalledWith([
            {
                address: photo.address,
                alternativeText: 'Verzonnen soep',
                height: 600,
                photo_id: '7',
                width: 800,
            },
        ]);
    });

    it('asks no folder or word that was not filled in', async () => {
        const asked = showWithShop(
            <PhotoChoice onChange={onChange} photos={[]} />,
            (address: string) =>
                address.startsWith('/admin/shop/photos')
                    ? { folders: [], pages: 1, photos: [photo] }
                    : {},
        );
        fireEvent.click(screen.getByRole('button', { name: 'photos.choose' }));
        await screen.findByText('Verzonnen soep');
        expect(asked.map(({ address }) => address)).toContain(
            '/admin/shop/photos?page=1',
        );
    });

    it('never takes the same photo twice', async () => {
        show([toChosenPhoto({ ...photo, alternativeText: 'Al gekozen' })]);
        fireEvent.click(screen.getByRole('button', { name: 'photos.choose' }));
        fireEvent.click(await screen.findByText('Verzonnen soep'));
        expect(onChange).not.toHaveBeenCalled();
    });

    it('marks the first one as the main photo', () => {
        show([toChosenPhoto(photo), { address: '/b.jpg', photo_id: '8' }]);
        expect(screen.getAllByText('photos.first')).toHaveLength(1);
        expect(screen.getByText('photos.noText')).toBeDefined();
    });
});
