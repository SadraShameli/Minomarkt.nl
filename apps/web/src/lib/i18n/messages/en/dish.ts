import type { Translated } from '@minomarkt/shared/translated';

import type { dish as source } from '~/lib/i18n/messages/nl/dish';

export const dish: Translated<typeof source> = {
    inPackages: {
        one: 'Part of this meal deal',
        several: 'Part of these meal deals',
    },
    kinds: {
        ayran: '{count, plural, one {{count} ayran} other {{count} ayran}}',
        baklava:
            '{count, plural, one {{count} portion of baklava} other {{count} portions of baklava}}',
        burger: '{count, plural, one {{count} burger} other {{count} burgers}}',
        cola: '{count, plural, one {{count} cola} other {{count} colas}}',
        dish: '{count, plural, one {{count} dish} other {{count} dishes}}',
        drink: '{count, plural, one {{count} drink} other {{count} drinks}}',
        fries: '{count, plural, one {{count} fries} other {{count} fries}}',
        friesOorlog:
            '{count, plural, one {{count} patat oorlog} other {{count} patat oorlog}}',
        kapsalon:
            '{count, plural, one {{count} kapsalon} other {{count} kapsalons}}',
        nuggets:
            '{count, plural, =1 {chicken nuggets} one {{count} chicken nuggets} other {{count} chicken nuggets}}',
        pizza: '{count, plural, one {{count} pizza} other {{count} pizzas}}',
        platter:
            '{count, plural, one {{count} platter} other {{count} platters}}',
        salad: '{count, plural, one {{count} salad} other {{count} salads}}',
        turkishPizza:
            '{count, plural, one {{count} Turkish pizza} other {{count} Turkish pizzas}}',
        wings:
            '{count, plural, one {{count} chicken wing} other {{count} chicken wings}}',
        wrap: '{count, plural, one {{count} wrap} other {{count} wraps}}',
        wrapOrBun:
            '{count, plural, one {{count} wrap or sandwich} other {{count} wraps or sandwiches}}',
    },
    morePackages: 'More meal deals',
    photo: 'Photo {number}',
    photos: 'Photos',
    pickup: {
        collect: {
            text:
                'Your food is waiting, nice and hot, at {place}. Parking is free.',
            title: 'Pick up your food',
        },
        compose:
            'Choose your options for each dish. Then the whole deal goes into your cart.',
        composeTitle: 'Build this deal',
        halal: {
            text: 'All our meat is halal and freshly prepared every day.',
            title: '100% halal',
        },
        moment: 'Choose your pickup time',
        order: {
            text: 'Put the whole deal in your cart in one go.',
            title: 'Order this deal',
        },
        title: 'How pickup works',
    },
    productNumber: 'Product number: {number}',
    receipt: {
        apart: 'Ordered separately',
        price: 'Deal price',
        saving: 'Deal saving',
        title: 'Price overview',
    },
    related: 'You might also like',
    reviews: {
        about:
            'Anyone can write a review. We read every review before it goes online. ‘Verified buyer’ means we could see from the order that the writer bought this dish. We haven’t checked this for other reviews. The score is the average of all approved reviews with stars.',
        account: 'Your review will show the name on your account.',
        agree:
            'By posting a review you agree to our <link>privacy policy</link>.',
        answer: 'Our reply',
        average: '{score} out of 5 stars on average',
        buyer: 'Verified buyer',
        count: '{count, plural, one {{count} review} other {{count} reviews}}',
        fields: {
            email: 'Please enter your email address.',
            name: 'Please enter your name.',
            stars: 'Please choose a number of stars.',
            text: 'Please write your review.',
        },
        google: 'Review us on Google',
        none: 'No reviews yet. Be the first to write one.',
        send: 'Send review',
        stars: '{count, plural, one {{count} star} other {{count} stars}}',
        starsOf: '{stars} out of 5 stars',
        thanks:
            'Thanks for your review! We check every review before it goes online.',
        title: 'Reviews',
        tooLong: 'Please use no more than {maximum} characters.',
        tooMany:
            'You’ve already posted a few reviews in the past hour. Please try again later.',
        unknownName: 'Customer',
        what: 'How was it?',
        write: 'Write a review',
        yours: 'Your rating',
    },
    usage: 'How to use',
};
