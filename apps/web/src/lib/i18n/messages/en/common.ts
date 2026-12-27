import type { Translated } from '@minomarkt/shared/translated';

import type { common as source } from '~/lib/i18n/messages/nl/common';

export const common: Translated<typeof source> = {
    form: {
        email: 'Email address',
        hide: 'Hide<field> password</field>',
        show: 'Show<field> password</field>',
    },
    home: 'Home',
    toHome: 'Back to the home page',
    views: {
        categories: 'Categories',
        contents: 'Contents',
        dishes: 'Dishes',
        moreAbout: 'More about {name}',
        nextArticles: 'Next articles',
        nextDish: 'Next dish',
        nextPhotos: 'Next photos',
        nextReview: 'Next review',
        order: 'Order<dish> {dish}</dish>',
        photos: 'Photos',
        placeOf: '{name}, {place} of {count}',
        previousArticles: 'Previous articles',
        previousDish: 'Previous dish',
        previousPhotos: 'Previous photos',
        previousReview: 'Previous review',
        rateUs: 'Review us on Google',
        slicesLeft:
            '{count, plural, one {{count} slice} other {{count} slices}} of {dish, select, baklava {baklava} turkish {Turkish pizza} other {pizza}} left',
        takeSlice:
            'Take a slice of {dish, select, baklava {baklava} turkish {Turkish pizza} other {pizza}}',
    },
};
