import type { Translated } from '@minomarkt/shared/translated';

import type { account as source } from '~/lib/i18n/messages/nl/account';

export const account: Translated<typeof source> = {
    addresses: {
        add: 'New address',
        back: 'Back to addresses',
        cancel: 'Cancel',
        default: 'Default',
        defaultChanged: 'Default address updated.',
        edit: 'Edit',
        editNamed: 'Edit address: {name}',
        editTitle: 'Edit address',
        empty: 'No addresses yet',
        errors: {
            noNumber: 'House number is missing.',
            phone: 'Enter a valid phone number.',
            postcode: 'Enter a postcode like 1234 AB.',
        },
        labels: {
            address_1: 'Street',
            address_2: 'House number and suffix',
            address_name: 'Label (e.g. Home, Work)',
            city: 'City',
            company: 'Company',
            first_name: 'First name',
            last_name: 'Last name',
            phone: 'Phone',
            postal_code: 'Postcode',
        },
        makeDefault: 'Make default',
        makeDefaultNamed: 'Make {name} the default address',
        remove: 'Delete',
        removed: 'Address deleted.',
        removeNamed: 'Delete address: {name}',
        removeQuestion: 'Delete address?',
        save: 'Save address',
        saveChanges: 'Save changes',
        saved: 'Address saved.',
        title: 'My addresses',
        useAsDefault: 'Use as default address',
        why: 'Save several addresses to check out faster.',
    },
    allergens: {
        consent:
            'Yes, save my allergens. This is health information. We only use it to warn you about dishes and orders.',
        consentMissing:
            'Please give your consent first. Without it we may not save your allergens.',
        kept: 'We’ll keep your allergens.',
        no: 'No, delete them',
        question:
            'You previously told us which allergens you want to avoid: {names}. We warn you about dishes containing any of them. This is health information, so we ask for your consent. You can withdraw it at any time in your preferences.',
        questionTitle: 'May we keep your allergens?',
        removed: 'Your allergens have been deleted. We won’t warn you anymore.',
        save: 'Save allergens',
        saved: 'Your allergens have been saved.',
        signedOut:
            'You’re no longer signed in. Sign in again and give it another try.',
        text: 'Choose the allergens you want to avoid in our suggestions and in your orders.',
        title: 'Allergies',
        withdraw: 'Withdraw consent',
        yes: 'Yes, keep them',
    },
    claim: {
        add: 'Add to my account',
        added: '{count, plural, one {{count} earlier order has been added to your account.} other {{count} earlier orders have been added to your account.}}',
        found: 'We found earlier orders with your email address that aren’t in your account yet.',
        linkSent:
            'Click the link in the email to continue. No email? Check your spam folder or contact us.',
        morePending:
            '{count, plural, one {Another {count} Mino Point will be added after pickup.} other {Another {count} Mino Points will be added after pickup.}}',
        notConfirmed: 'Confirm your email address to add your earlier orders.',
        nothingLeft: 'Your earlier orders are already in your account.',
        pending:
            '{count, plural, one {{count} Mino Point will be added after pickup.} other {{count} Mino Points will be added after pickup.}}',
        received:
            '{count, plural, one {You’ve received {count} Mino Point.} other {You’ve received {count} Mino Points.}}',
        sendLink: 'Send the link',
    },
    details: {
        currentPassword: 'Current password',
        currentPasswordHint: 'Only needed if you change your email address.',
        defaultAddress: {
            text: 'Filled in for you at checkout. You can also leave this empty.',
            title: 'Default address',
        },
        google: {
            connect: 'Connect',
            connected: 'Google account connected.',
            connectLabel: 'Connect Google account',
            disconnect: 'Disconnect',
            disconnected: 'Google account disconnected.',
            disconnectLabel: 'Disconnect Google account',
            isConnected: 'Connected to your account.',
            isNotConnected: 'Not connected to your account yet.',
            title: 'Sign in with Google',
        },
        names: {
            displayName: 'Display name',
            firstName: 'First name',
            lastName: 'Last name',
        },
        noConfirmation:
            'We couldn’t send the confirmation email. Your email address hasn’t changed. Please try again later.',
        password: {
            change: 'Change password',
            first: 'Set a password',
            firstText:
                'You don’t have your own password yet. Ask for a link to choose one.',
            forgotten: 'Forgot your password? Send a link by email',
            linkSent:
                'Click the link in the email to choose your password. No email? Check your spam folder or contact us.',
            linkSentBefore:
                'You’ve only just asked for a link. Please wait a moment before asking for a new one.',
            sendLink: 'Send the link',
        },
        passwordForEmail:
            'Enter your current password to change your email address.',
        save: 'Save changes',
        saved: 'Your details have been saved.',
        savedConfirmEmail:
            'Your details have been saved. Click the link in the email to {email} to confirm your new address. Until then we’ll keep using your old one. No email? Check your spam folder or contact us.',
        text: 'Update your name and email address.',
        title: 'Account',
    },
    frame: {
        alreadySignedOut:
            'You were already signed out here. Another account is signed in now.',
        everything: 'All',
        kind: 'Type',
        navigation: {
            details: 'Details',
            label: 'Account navigation',
            orders: 'Orders',
            overview: 'Overview',
            points: 'Mino Points',
            pointsShort: 'Points',
            saved: 'Favourites',
        },
        order: 'Order food',
        otherFilter: 'Choose another filter.',
        otherWord: 'Try another word.',
        otherWordOrFilter: 'Try another word or clear the filters.',
        retry: 'Try again',
        signOut: 'Sign out',
        tabs: {
            addresses: 'Addresses',
            details: 'Account details',
            label: 'My details',
            preferences: 'Preferences',
        },
        titles: {
            account: 'My account',
            details: 'My details',
            order: 'Order details',
            orders: 'My orders',
            points: 'Mino Points',
            saved: 'Favourites',
        },
    },
    orderAgain: {
        text: 'We’re putting your dishes in your cart.',
        title: 'Order again',
    },
    orders: {
        actions: {
            again: 'Order again',
            follow: 'Track order',
            followShort: 'Track',
            look: 'View order',
            lookShort: 'View',
            pay: 'Pay now',
        },
        all: 'See all orders',
        count: '{count, plural, one {{count} order} other {{count} orders}}',
        details: {
            collector: 'Picked up by',
            lines: 'Order',
            note: 'Notes',
            phone: 'Phone',
            pickup: 'Pickup details',
            receipts: 'Receipts',
        },
        empty: 'No orders yet',
        kinds: {
            cancelled: 'Cancelled',
            notPickedUp: 'Not picked up',
            open: 'In progress',
            pickedUp: 'Picked up',
        },
        more: '{names} and {count} more',
        noneFound: 'No orders found',
        notFound: 'Order not found',
        number: 'Order {number}',
        pages: 'Pages of orders',
        pickupMoment: 'Pickup time:',
        products: '{count, plural, one {{count} item} other {{count} items}}',
        review: {
            text: 'Write a review of your dish.',
            title: 'How was it?',
        },
        search: 'Search by dish or number',
        text: 'View your orders and track their status.',
        today: 'Today',
    },
    overview: {
        again: 'Order this again',
        greeting: 'Hi, {name}',
        greetingWaiting: 'Hi, <name></name>',
        missingPage: 'This page doesn’t exist. Here’s your overview.',
        ordered: 'Ordered on {date}',
        pickup: 'Pickup: {day}',
        recent: 'Recent orders',
        tiles: {
            addresses: '{count} saved',
            details: 'Name, email address and password',
            points: '{count, plural, one {{count} Mino Point} other {{count} Mino Points}}',
            pointsToGo:
                '{count, plural, one {{count} point to go until {reward} off} other {{count} points to go until {reward} off}}',
            pointsWorth: '{worth} to spend',
            preferences: 'Allergies and pickup time',
            saved: '{count, plural, one {{count} saved dish} other {{count} saved dishes}}',
        },
        title: 'Account',
    },
    ownData: {
        cancel: 'Cancel',
        copy: 'Request a copy of your data',
        copyAsked:
            'Click the link in the email to request your copy. No email? Check your spam folder or contact us.',
        erase: 'Delete account',
        eraseAsked:
            'We’ll only delete your account once you click the link in the email. No email? Check your spam folder or contact us.',
        erased: 'Your addresses, favourites, allergens and Mino Points will be gone. You can’t undo this.',
        eraseQuestion: 'Delete account?',
        kept: 'We keep a record of the dishes and amounts on each order for 7 years for tax purposes, without your name and contact details.',
        text: 'You can get a copy of your data or have your account deleted. You confirm it with a link in your email.',
        title: 'Your data',
        waitsForOrder:
            'You still have an open order. We’ll delete your account as soon as it’s finished.',
    },
    points: {
        count: '{count, plural, one {{count} entry} other {{count} entries}}',
        earning:
            'You earn {rate} {count, plural, one {point} other {points}} for every {euro}.',
        enough: 'You have enough points for a discount. Use them at checkout.',
        enoughFor: 'You can now get {discount} off at checkout.',
        expiresNext:
            '{count, plural, one {{count} point expires on {date}.} other {{count} points expire on {date}.}}',
        expiry: {
            inactivity:
                '{count, plural, one {Your points expire after {count} day without new points or a discount.} other {Your points expire after {count} days without new points or a discount.}}',
            never: 'Your points don’t expire.',
            rolling:
                '{count, plural, one {Your points expire {count} day after you earn them.} other {Your points expire {count} days after you earn them.}}',
        },
        filters: {
            earned: 'Earned',
            redeemed: 'Used',
        },
        history: 'Points history',
        howItWorks: 'How it works',
        kinds: {
            earned: 'Earned',
            expired: 'Expired',
            manual: 'Correction',
            pending: 'On the way',
            redeemed: 'Used',
            restored: 'Given back',
            reversed: 'Taken back',
        },
        negative: 'We’ll adjust your balance the next time you earn points.',
        none: 'You haven’t earned any points yet.',
        noneFound: 'No entries found',
        off: 'You can’t earn Mino Points at the moment.',
        pages: 'Pages of the points history',
        progress: 'Progress towards your Mino Points discount',
        progressValue: '{balance} of {target} points',
        reversedWithOrder:
            'If an order is cancelled or refunded, its points are reversed.',
        steps: {
            collect: {
                text: 'Your points are added after pickup.',
                title: 'Pick up your order',
            },
            earn: {
                deposit: 'Deposits don’t count.',
                title: 'Earn with every order',
            },
            redeem: {
                minimum:
                    '{count, plural, one {You get a discount once you have {count} point.} other {You get a discount once you have {count} points.}}',
                minimumReward:
                    '{count, plural, one {You get {reward} off once you have {count} point.} other {You get {reward} off once you have {count} points.}}',
                text: 'You use them at checkout.',
                title: 'Use your points',
                worth: 'Each point is worth {worth}.',
            },
        },
        table: {
            afterPickup: 'Added after pickup',
            balance: 'Balance',
            date: 'Date',
            order: 'Order',
            points: 'Points',
            value: 'Value',
            what: 'Description',
        },
        toGo: '{count, plural, one {{count} point to go until your discount.} other {{count} points to go until your discount.}}',
        toGoReward:
            '{count, plural, one {{count} point to go until {reward} off.} other {{count} points to go until {reward} off.}}',
        toGoWaiting:
            '<points></points> points to go until <reward></reward> off.',
        unit: '{count, plural, one {point} other {points}}',
        worth: 'Worth {worth}',
    },
    preferences: {
        messages: {
            newsletter: {
                text: 'Deals, new dishes and seasonal specials.',
                title: 'Newsletter',
            },
            reminder: {
                text: 'A short reminder on the day you pick up your order.',
                title: 'Pickup reminder',
            },
            reviewRequest: {
                text: 'After pickup we ask how you liked your order.',
                title: 'Review requests',
            },
            title: 'Messages',
        },
        pickupTime: {
            none: 'No preference',
            text: 'At checkout we select this pickup time if it’s available.',
            title: 'Preferred pickup time',
        },
        save: 'Save preferences',
        saved: 'Preferences saved.',
        savedNewsletterBusy:
            'Your preferences have been saved, except the newsletter. We can’t send any more confirmation emails today. Please switch the newsletter on again tomorrow.',
        savedNewsletterFailed:
            'Your preferences have been saved, but signing up for the newsletter didn’t work. Please try again later.',
        savedNewsletterInvited:
            'Preferences saved. Click the link in the email we’re sending you to sign up for the newsletter.',
    },
    saved: {
        empty: 'You don’t have any favourites yet.',
        noneFound: 'No dishes found',
        pages: 'Pages of your favourites',
        search: 'Search your favourites',
        text: 'Save your favourite dishes so you can quickly find and order them later.',
    },
};
