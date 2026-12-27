import type { Translated } from '@minomarkt/shared/translated';

import type { pages as source } from '~/lib/i18n/messages/nl/pages';

export const pages: Translated<typeof source> = {
    alert: {
        code: {
            asking: {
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
    article: {
        cateringText:
            'Tell us the date, how many people and what you’d like. We’ll get back to you about the menu, the price and pickup.',
        cateringTitle: 'Food for a group?',
        changed: 'Updated <time>{date}</time>',
        minutes: '{minutes} min read',
        more: 'More from our food guide',
        orderAction: 'Order online',
        orderText:
            'Order online at {shop} and pick up your food hot at {place}.',
        orderTitle: 'Feeling hungry?',
    },
    articles: {
        all: 'All',
        count: '{count, plural, one {{count} article} other {{count} articles}}',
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
        message: 'Message us on WhatsApp',
        route: 'Directions',
    },
    cookies: {
        head: {
            name: 'Name',
            period: 'Kept for',
            purpose: 'Purpose',
            sharing: 'Sharing data',
            title: 'Cookies',
            use: 'What it’s for',
        },
        nothingStored: 'This service doesn’t place cookies on our site.',
        notShared: 'This data isn’t shared with anyone else.',
        periods: {
            browser: 'Until you close the browser',
            cartOrTab:
                'Until the dishes are in your cart, or until you close the tab',
            cleared: 'Until you clear them',
            customer:
                '14 days with “Stay signed in”, otherwise until you close the browser, 2 days at most',
            day: '1 day',
            days10: '10 days',
            days14: '14 days',
            hour: '1 hour',
            hourOrTab: '1 hour, or until you sign out or close the tab',
            hours10: '10 hours',
            link: 'Until you use the link, 1 hour at most',
            minutes10: '10 minutes',
            minutes2: '2 minutes',
            minutes20: '20 minutes',
            minutes30: '30 minutes',
            months6: '6 months',
            orderOrTab: 'Until you order, sign out or close the tab',
            refusal: 'Until you refuse statistics or clear it yourself',
            seen: 'Until you’ve seen it, 10 minutes at most',
            signedIn: 'As long as you stay signed in',
            tab: 'Until you close the tab',
            testOrder: '60 minutes, or until the order is in',
            year: '1 year',
            years2: '2 years',
        },
        purposes: {
            accountLink:
                'Keeps the link from your email until you click the button',
            analyticsFlash:
                'Counts sign-ins, new accounts, reviews and repeat orders after you move to another page',
            cart: 'Keeps your cart',
            cartCount: 'Shows how many items are in your cart',
            checkoutDraft: 'Keeps what you fill in at the checkout',
            choice: 'Remembers your cookie choice',
            customer: 'Keeps you signed in',
            dishPreview: 'Shows a dish before it goes online',
            formDraft: 'Keeps what you fill in on a form in your account',
            googleState: 'Makes sure only you finish signing in with Google',
            joinPages: 'Groups page views from the same visit',
            language: 'Remembers the language you chose',
            map: 'Remembers that you want to see the map',
            menuBoard: 'Remembers your choices on the Menu TV page',
            messages:
                'Takes a message to the next page, such as what changed in your cart after signing in or ordering again',
            orderAgain:
                'Makes sure a reorder link can only place an order once',
            orderPass:
                'Lets the owner place one test order while ordering is off. Visitors don’t get this cookie',
            origin: 'Remembers which site you came from',
            pagePassword:
                'Remembers that you entered the password of a protected page',
            pagePreview: 'Shows a page before it goes online',
            recording: 'Keeps the recording of a visit together',
            returning: 'Recognises a returning visitor',
            searchChoice: 'Remembers which search result you chose',
            searcher: 'Recognises a visitor who searches',
            searchWord:
                'Remembers which search term led you to select a result',
            signedIn:
                'Remembers that you’re signed in, without any details about you',
            staff: 'Keeps a staff member signed in',
            staffLanguage: 'Remembers the language of the dashboard',
            staffLook: 'Remembers the language and colours of the dashboard',
            staffNotices:
                'Remembers which notices in the dashboard have been read',
            staffReload: 'Stops the dashboard from loading over and over',
            staffState: 'Links the sign-in to this browser',
            staffTheme:
                'Remembers whether the dashboard is in light or dark mode',
            toldCoupons:
                'Remembers which expired discount code you’ve already been told about after signing in',
            welcome:
                'Remembers you were on the welcome page, so you get the welcome discount',
        },
        services: {
            ads: {
                name: 'Google Ads',
                use: 'Google may use data about your visit and your order to build a profile, tailor ads on other sites to you and measure whether they work. There are no ads on our site. Only starts after your consent.',
            },
            algolia: {
                name: 'Search by Algolia',
                use: 'Finds dishes and pages when you type a search term. Algolia then gets your search terms and your IP address.',
            },
            algoliaMeasuring: {
                name: 'Algolia statistics',
                use: 'Measures which search results are chosen and which dishes are then ordered. Only starts after your consent.',
            },
            analytics: {
                name: 'Google Analytics',
                use: 'Counts visitors and orders. Runs until you refuse.',
            },
            clarity: {
                name: 'Clarity',
                use: 'Shows how visitors use a page. Only starts after your consent.',
            },
            googleSignIn: {
                name: 'Sign in with Google',
                use: 'A button to sign in with your Google account, on the Account and Checkout pages.',
            },
            maps: {
                name: 'Google Maps',
                use: 'Shows the map with our shop. Only loads after your consent, or when you click Show map. Google then gets your IP address.',
            },
            mollie: {
                name: 'Mollie',
                use: 'Paying with iDEAL or card. The card fields come from Mollie and only load when you choose card. Mollie then gets your IP address.',
            },
            origin: {
                name: 'Where orders come from',
                use: 'Records which site you came from when you place an order. This continues until you decline.',
            },
            reviews: {
                name: 'Google customer reviews',
                use: 'Asks after an order whether Google may email you for a review. Only starts after your consent.',
            },
            sentry: {
                name: 'Sentry recordings',
                use: 'Sometimes records how a page works, so we can find faults. All text and everything you fill in is hidden. Only starts after your consent. Fault reports and speed measurements can also go to Sentry without consent. Our privacy policy tells you what they contain.',
            },
            shop: {
                name: 'Mino Grill & Toast',
                use: 'Your cart, ordering, signing in to your account and your cookie choice.',
            },
            staff: {
                name: 'Staff only',
                use: 'Signing in and working behind the scenes. Visitors don’t get these cookies.',
            },
            tagManager: {
                name: 'Google Tag Manager',
                use: 'Starts Google Analytics and Clarity and passes your cookie choice on to Google. Loads from your first visit until you refuse statistics and marketing. Google then gets your IP address and details of your browser.',
            },
        },
        sharedWith: 'This data goes to {company}.',
    },
    facts: {
        daily: 'Daily from {opens} to {closes}',
        day: '{day} from {opens} to {closes}',
        delivery: 'Delivery',
        elsewhere:
            'Rather have it delivered? Check on {service} whether your address is in the delivery area.',
        order: 'Ordering',
        ownPickup:
            '{shop} doesn’t offer its own delivery service. You order online and pick up your food at {place}.',
        parking: 'Parking',
        parkingFree: 'Parking is free at {place}.',
        pay: 'Paying',
        pickup: 'Food pickup',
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
        dutchCounts: 'The Dutch text takes precedence.',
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
        },
    },
    orderFood: 'Order food',
    ownData: {
        deadLink:
            'This link no longer works. Ask for your data again in your account.',
        fileName: 'my-details',
        machine: 'As a data file (JSON)',
        readable: 'Download my data',
        saved: 'Done. The file is in your downloads.',
        text: 'Download a copy of your data here. You can do this for 7 days, as often as you like. Keep the file somewhere safe. With the data file, another program can read your data.',
        title: 'My data',
        wrongLink:
            'This link isn’t right. Ask for your data again in your account.',
    },
    packages: {
        googleText:
            'Meal deals at [winkel]: order pizza, döner, kapsalon and snacks together for less and pick them up hot in [plaats].',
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
    receipt: {
        notFound: 'We can’t find this receipt.',
        notMade: 'We can’t make the receipt right now. Try again in a moment.',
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
                text: 'Don’t want pickup reminders from us? You’ll still get other messages about your orders.',
                title: 'Stop pickup reminders?',
            },
            done: {
                text: 'We won’t send you pickup reminders. You’ll still get other messages about your orders.',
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
    titles: {
        order: 'Your order',
    },
    usual: {
        allArticles: 'All articles',
        articles: 'From our food guide',
        facts: 'Good to know',
        welcome: 'Welcome to Mino',
    },
};
