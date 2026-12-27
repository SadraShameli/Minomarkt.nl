import type { Translated } from '@minomarkt/shared/translated';

import type { pages as source } from '~/lib/i18n/messages/nl/pages';

export const pages: Translated<typeof source> = {
    alert: {
        confirm: {
            asking: {
                text: 'Would you like an email when this dish is back?',
                title: 'Confirm your stock alert',
            },
            button: 'Confirm',
            done: {
                text: 'We’ll let you know as soon as you can order this dish again.',
                title: 'Your stock alert is on',
            },
            failed: {
                text: 'This link has expired or isn’t right. Ask for the alert again on the dish page.',
                title: 'That didn’t work',
            },
        },
        page: 'Stock alert',
        stop: {
            asking: {
                text: 'No longer want an email when this dish is back?',
                title: 'Turn off your stock alert?',
            },
            button: 'Unsubscribe',
            done: {
                text: 'We won’t message you about this dish any more.',
                title: 'You’re unsubscribed',
            },
            failed: {
                text: 'This unsubscribe link doesn’t work. Get in touch and we’ll do it for you.',
                title: 'That didn’t work',
            },
        },
    },
    allPackages: 'See all meal deals',
    article: {
        cateringText:
            'Tell us the date, how many people and what you’d like. We’ll get back to you about the menu, the price and pick-up.',
        cateringTitle: 'Food for a group?',
        changed: 'Updated <date>{date}</date>',
        minutes: '{minutes} min read',
        more: 'More from our food guide',
        orderAction: 'Order online',
        orderText:
            'Order online at {shop} and pick up your food hot at {place}.',
        orderTitle: 'Feeling hungry?',
    },
    articles: {
        all: 'All',
        clearFilters: 'Clear filters',
        clearWord: 'Clear search',
        count:
            '{count, plural, one {{count} article} other {{count} articles}}',
        noAnswer: 'Search isn’t working right now. Try again in a moment.',
        none: 'No articles found',
        otherFilter: 'Try another filter.',
        otherWord: 'Try another word.',
        otherWordOrFilter: 'Try another word or clear the filters.',
        pager: 'Article pages',
        search: 'Find an article',
        topic: 'Topic',
    },
    callUs: 'Call us',
    catering: {
        action: 'Request catering',
        pickup: 'You pick up your order at {shop}, {street}, {city}.',
        steps: 'How it works',
    },
    contact: {
        email: 'Email',
        message: 'Send us a message',
        route: 'Directions',
    },
    facts: {
        address: 'Address',
        daily: 'Daily from {opens} to {closes}',
        day: '{day} from {opens} to {closes}',
        delivery: 'Delivery',
        elsewhere:
            'Rather have it delivered? Check on {service} whether your address is in the delivery area.',
        order: 'Ordering',
        ownPickup:
            '{shop} doesn’t deliver itself. You order online and pick up your food at {place}.',
        parking: 'Parking',
        parkingFree: 'Parking is free at {place}.',
        pay: 'Paying',
        phone: 'Phone',
        pickup: 'Food pick-up',
        ways: {
            applepay: 'with Apple Pay',
            bancontact: 'with Bancontact',
            cash: 'in cash when you pick up',
            creditcard: 'by card',
            ideal: 'with iDEAL or Wero',
            paypal: 'with PayPal',
        },
        waysToPay: '{ways} or {last}',
    },
    home: {
        address: 'You’ll find us at {street} in {city}.',
        addressInCentre: 'You’ll find us in {centre}, {street} in {city}.',
        favourites: 'Favourites',
        pizzas: 'Pizzas',
    },
    legal: {
        consent: 'Manage consent',
        dutchCounts:
            'This is a translation to help you. The Dutch text is the one that counts.',
        dutchText: 'Read the Dutch text',
    },
    link: {
        contact: 'Contact us',
        tooMany:
            'You’ve tried this too many times. Wait a moment and try again.',
    },
    missing: {
        seeAll: 'See everything',
        text: 'This page doesn’t exist or has moved. Search for a dish or pick a category.',
        title: 'This page is all gone',
    },
    newsletter: {
        again: 'Sign up again',
        done: {
            text: 'Great to have you! You’ll get our newsletter from now on. You can unsubscribe any time at the bottom of every email.',
            title: 'You’re signed up',
        },
        failed: {
            text: 'This link has expired or was already used. Sign up again at the bottom of this page.',
            title: 'Sign-up didn’t work',
        },
        trail: 'Newsletter',
        waiting: {
            text: 'We couldn’t finish your sign-up just now. Click the link in the email again in a few minutes.',
            title: 'One moment',
        },
    },
    orderFood: 'Order food',
    ourPackages: 'Have a look at our meal deals',
    ownData: {
        busy: 'One moment',
        deadLink:
            'This link no longer works. Ask for your details again in your account.',
        fileName: 'my-details',
        machine: 'As a data file (JSON)',
        readable: 'Download my details',
        saved: 'Done. The file is in your downloads.',
        text: 'Download a copy of your details here. You can do this for 7 days, as often as you like. Keep the file somewhere safe. With the data file, another program can read your details.',
        title: 'My details',
        wrongLink:
            'This link isn’t right. Ask for your details again in your account.',
    },
    packages: {
        googleText:
            'Meal deals at [winkel]: order pizza, döner, kapsalon and snacks together for less and pick them up hot in [plaats].',
        name: 'Meal deals',
        question: 'What are you in the mood for?',
        text: 'Pizza, döner, kapsalon, snacks and drinks in one great-value order, from a meal for yourself to a bundle for the whole family. Put yours together and pick it up hot in [plaats].',
        title: 'Meal deals and bundles',
    },
    password: {
        field: 'Password',
        open: 'Open page',
        text: 'Enter the password to open the page.',
        title: 'This page is protected',
        trail: 'Protected page',
        wait: 'You’ve tried this too many times.\nTry again in {count, plural, one {{count} minute} other {{count} minutes}}.',
        wrong: 'That password isn’t right.\nTry again.',
    },
    shop: 'Shop',
    stop: {
        button: 'Unsubscribe',
        failed: {
            text: 'This unsubscribe link doesn’t work. Get in touch and we’ll do it for you.',
            title: 'That didn’t work',
        },
        page: 'Unsubscribe',
        reminder: {
            asking: {
                text: 'Don’t want pick-up reminders from us? You’ll still get other messages about your orders.',
                title: 'Stop pick-up reminders?',
            },
            done: {
                text: 'We won’t send you pick-up reminders. You’ll still get other messages about your orders.',
                title: 'You’re unsubscribed',
            },
        },
        review: {
            asking: {
                text: 'Don’t want us to ask you for reviews? You’ll still get messages about your orders.',
                title: 'Stop review requests?',
            },
            done: {
                text: 'We won’t ask you for reviews. You’ll still get messages about your orders.',
                title: 'You’re unsubscribed',
            },
        },
    },
    table: 'Table',
    tableOf: 'Table: {title}',
    usual: {
        allArticles: 'All articles',
        articles: 'From our food guide',
        cart: 'Your basket',
        checkout: 'Checkout',
        facts: 'Good to know',
        welcome: 'Welcome to Mino',
    },
};
