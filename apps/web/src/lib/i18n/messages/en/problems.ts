import type { Translated } from '@minomarkt/shared/translated';

import type { problems as source } from '~/lib/i18n/messages/nl/problems';

export const problems: Translated<typeof source> = {
    account: {
        addressInUse:
            'This email address already belongs to another account. Your email address hasn’t changed.',
        addressInUseGoogle:
            'An account already exists for this email address. Sign in using the link in your email, then connect your Google account under My details.',
        askLater: 'Too many requests. Please try again later.',
        deadLink:
            'This link is invalid or has already been used. Request a new one.',
        googleInUse: 'This Google account already belongs to another account.',
        googleUnconfirmed: 'Google didn’t give us a verified email address.',
        messageOff: 'We can’t send this email right now. Please contact us.',
        messageOffSignIn:
            'We can’t email you a sign-in link right now. Sign in with your password or with Google.',
        noMailToday:
            'We can’t send any more account emails today. Please try again tomorrow.',
        noMailTodayPassword:
            'We can only send a few account emails today. If you don’t receive one, please try again tomorrow.',
        noMailTodaySignIn:
            'We can’t email you a sign-in link today. Sign in with your password or with Google, or try again tomorrow.',
        otherCustomer:
            'You’re now signed in with another account. Nothing has been saved.',
        passwordTooShort: 'Use at least {minimum} characters.',
        postcodeInvalid: 'This postcode isn’t valid.',
        postcodeUnavailable:
            'Address search isn’t working right now. Please fill in your street and city yourself.',
        postcodeUnknown: 'Address not found.',
        signInFailed:
            'This email address or password isn’t right. You can also sign in with a link by email or with Google.',
        signInFailedGoogle:
            'Signing in with Google didn’t work. Try again or choose another way.',
        staffAddress: 'Please use the staff sign-in page.',
        tooManySignIns:
            'Too many sign-in attempts. Please try again in a few minutes.',
        wrongPassword: 'This password isn’t right. Please try again.',
    },
    shop: {
        allergens: '{item} contains allergens you want to avoid: {names}.',
        alreadyOrdered: 'You’ve already placed this order.',
        busy: 'It’s very busy right now. Try again in a few seconds.',
        cartEmpty: 'Your cart is empty',
        checkDetails: 'Check your details and try again.',
        choiceOff:
            'Your choice for {group} is no longer available. Pick something else.',
        choiceRequired: 'Make a choice for {group}.',
        choiceTooFew:
            'Pick at least {minimum, plural, one {{minimum} option} other {{minimum} options}} for {group}.',
        choiceTooMany:
            'You can pick up to {maximum, plural, one {{maximum} option} other {{maximum} options}} for {group}.',
        confirmPickup:
            'Before you go on, tick the box to confirm that you’ll pick up this order yourself.',
        coupon: {
            alreadyAdded: 'Discount code “{code}” has already been applied.',
            email: 'Enter a valid email address at checkout to use discount code “{code}”.',
            expired: 'Discount code “{code}” has expired.',
            maximum: 'Discount code “{code}” works for orders up to {amount}.',
            minimum:
                'Discount code “{code}” applies to orders of {amount} or more.',
            notForAll:
                'Discount code “{code}” doesn’t work for everything in your cart.',
            notForThese:
                'Discount code “{code}” doesn’t work for the items in your cart.',
            notOnOffer:
                'Discount code “{code}” doesn’t work for items on offer.',
            notYet: 'Discount code “{code}” isn’t valid.',
            standsAlone:
                'Discount code “{code}” has already been applied and can’t be combined with another code.',
            unknown: 'Discount code “{code}” doesn’t exist.',
            used: 'Discount code “{code}” has been used as often as allowed.',
        },
        couponGone: {
            gone: 'Discount code “{code}” has been taken out of your cart.',
            minimum:
                'We’ve removed discount code “{code}” from your order. It only applies to orders of {amount} or more.',
            otherCode:
                'Discount code “{code}” has been taken out of your cart: discount code “{other}” can’t be combined with another code.',
            points: 'Your Mino Points discount has been removed: discount code “{code}” can’t be combined with Mino Points.',
            reason: 'Discount code “{code}” has been taken out of your cart: {reason}',
            sameCode:
                'Discount code “{code}” has been taken out of your cart: this code can’t be combined with another code.',
        },
        dishMaximum: '{name}: no more than {maximum}× per order.',
        gone: '{name} is no longer available.',
        itemsMaximum:
            'No more than {maximum, plural, one {{maximum} item} other {{maximum} items}} per order. Every dish in a meal deal counts.',
        lineGone: 'This dish is no longer in your cart.',
        noTimes: 'There are no pickup times right now. Please contact us.',
        off: '{name} isn’t available right now.',
        orderingOff: 'Online ordering is off at the moment.',
        orderingOffUntil:
            'Online ordering is off at the moment. You can order again from {moment}.',
        packageGone: 'This meal deal is no longer available.',
        paymentFailed:
            'We couldn’t start the payment. Try again or choose another way to pay. Contact us if it keeps happening.',
        paymentWaits:
            'We’re getting your payment ready. This takes a few seconds.',
        points: 'You can’t use your Mino Points right now.',
        pointsGone:
            'Your Mino Points balance has just changed and isn’t enough for this discount. We’ve removed the discount, so check the total and place your order again.',
        preorderClosed: 'Pre-orders for {name} are closed.',
        preorderDays:
            'Your cart has pre-orders for different pickup days. Place a separate order for each day.',
        required: {
            email: 'Enter your email address.',
            firstName: 'Enter your first name.',
            lastName: 'Enter your last name.',
            note: 'Add a note.',
            phone: 'Enter your phone number.',
        },
        stockGone: '{name} is out of stock.',
        stockLow: 'Only {left}× {name} left.',
        timeFull:
            'Sorry, this pickup time has just filled up. Pick another time.',
        timeMissing: 'Choose a pickup time to finish your order.',
        timeOff: 'This pickup time isn’t available. Pick another time.',
        tooLong:
            'Use no more than {maximum, plural, one {{maximum} character} other {{maximum} characters}}.',
        tooMany: 'Too many requests. Try again later.',
        totalChanged: 'Your order has changed',
        validPhone: 'Enter a valid phone number.',
        weightMaximum: 'No more than {maximum} kg per order.',
        welcome: {
            firstOrder:
                'The welcome discount is only for your first online order. We’ve removed the code, so check the new total and order again.',
            minimum:
                'Your welcome discount applies to orders of {amount} or more. We’ll automatically reapply it when your order qualifies again.',
            removed: 'Your welcome discount has been removed.',
            standsAlone:
                'Your welcome discount has been removed: discount code “{code}” can’t be combined with another code.',
        },
    },
};
