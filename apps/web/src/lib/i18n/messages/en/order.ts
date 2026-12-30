import type { Translated } from '@minomarkt/shared/translated';

import type { order as source } from '~/lib/i18n/messages/nl/order';

export const order: Translated<typeof source> = {
    actions: {
        again: 'Order again',
        cancel: 'Cancel order',
        cashOrOther: 'Pay in cash or another way',
        change: 'Change order',
        contact: 'Contact',
        continuePaying: 'Continue payment',
        keepShopping: 'Back to the menu',
        myOrders: 'See my orders',
        otherWay: 'Pay another way',
        payAgain: 'Try payment again',
        payDifference: 'Pay now',
        payOnline: 'Pay online now',
        refresh: 'Refresh page',
        review: 'Review us on Google',
        signIn: 'Sign in or create an account',
        tryAgain: 'Try again',
    },
    cards: {
        collector: 'Who picks it up',
        keepLink: 'Keep your link',
        note: 'Notes',
        onward: 'Fancy something else?',
        onwardText: 'See your orders or have a look at what else we make.',
        onwardTextGuest: 'Have a look at what else we make for you.',
        order: 'Your order',
        parking: 'Parking is free at {place}.',
    },
    extras: {
        chargeback:
            'Your bank has taken your payment back. Please call us on {phone}.',
        difference: '{difference}. You can also pay this at pickup.',
        differenceAmount: 'Still to pay: {amount}',
        onlineFailed:
            'The online payment didn’t go through. Pay {amount} at pickup, or try again.',
        onlineOpen:
            'Your online payment is still in progress. If it doesn’t work, you’ll pay at pickup.',
        paidTwice: 'You paid {amount} too much. We have sent it back.',
        paidTwiceStillOwed:
            'You paid {amount} too much. We will send it back to you.',
        pointsEarned:
            'You earned {count, plural, one {{count} Mino Point} other {{count} Mino Points}} with this order.',
        pointsExpected:
            'You’ll earn {count, plural, one {{count} Mino Point} other {{count} Mino Points}} once this order is picked up.',
        pointsGivenBack:
            '{count, plural, one {You got back {count} Mino Point you had used.} other {You got back {count} Mino Points you had used.}}',
        pointsInvitation:
            'With an account you earn Mino Points on every order.',
        pointsTakenOff:
            '{count, plural, one {{count} Mino Point earned with this order was taken back.} other {{count} Mino Points earned with this order were taken back.}}',
        timeChanged: 'Your pickup time has changed.',
    },
    facts: {
        chosenMoment: 'Chosen pickup time',
        moment: 'Pickup time',
        number: 'Order',
        placedAt: 'Placed on',
    },
    hidden: {
        noAccess:
            'Use the original confirmation link for your order. Don’t have it? Contact us and keep your order number at hand.',
        outOfReach:
            'We can’t show your order right now. Try again in a few minutes. Your order is safe with us.',
        title: 'Order can’t be shown',
    },
    keep: {
        copied: 'Copied',
        copy: 'Copy link',
        selected: 'Selected',
        text: 'We won’t send you a confirmation. You can check your order status at any time using this link. Keep it safe and don’t share it: anyone with the link can see your order. If anything changes, we’ll let you know.',
    },
    pay: {
        button: {
            cash: 'Order and pay at pickup',
            confirm: 'Confirm order',
            free: 'Place order',
            now: 'Pay now',
            online: 'Order and pay',
        },
        card: {
            check: 'Check your card details and try again.',
            checkField: 'Check this field.',
            code: 'CVC/CVV',
            expiry: 'Expiry date (MM / YY)',
            holder: 'Name on card',
            notPossible:
                'Card payment isn’t working right now. Please choose another way.',
            number: 'Card number',
            safe: 'Secure payment by Mollie',
        },
        choice: 'Payment method',
        needsScripts:
            'This page needs JavaScript for payment. Turn it on, or call us on {phone}.',
        none: 'There are no payment methods available. Contact us or try again later.',
        privacy: 'By continuing you agree to our <link>privacy policy</link>.',
        recovery: 'Payment page not opening? View your order',
        sentence: {
            applepay: 'with Apple Pay',
            bancontact: 'with Bancontact',
            cash: 'in cash at pickup',
            creditcard: 'by card',
            googlepay: 'with Google Pay',
            ideal: 'with iDEAL or Wero',
            paypal: 'with PayPal',
        },
        title: 'Complete payment',
        total: 'Total including VAT',
        unsure: 'Something went wrong. Check whether money has already been taken before you pay again.',
        ways: {
            card: 'Card',
            cash: 'Cash at pickup',
        },
    },
    press: {
        bankChecks:
            'Your payment is still being checked. Wait a moment, or cancel first.',
        changed:
            'Your previous order has been cancelled. Check out again to place your order.',
    },
    questions: {
        cancel: {
            text: 'We won’t prepare your order and your pickup time will be released.',
            title: 'Cancel order?',
            yes: 'Cancel order',
        },
    },
    receipts: {
        invoice: 'View invoice',
        newTab: '(PDF, opens in a new tab)',
        receipt: 'View receipt',
        refund: 'View refund receipt',
    },
    refunds: {
        difference: 'Difference refunded after a change',
        differenceOnItsWay: 'Difference after a change, on its way to you',
        done: 'Refunded',
        left: 'Total after refund',
        onItsWay: 'Refund on its way',
        owed: 'We still owe you',
        removed: '{name} (taken off the order)',
    },
    steps: {
        done: 'Done',
        label: 'Status of your order',
        pickedUp: 'Picked up',
        preparing: 'Being prepared',
        ready: 'Ready for pickup',
        received: 'Received',
    },
    texts: {
        bankChecks:
            'Your pickup time has passed and your payment isn’t confirmed. Has money been taken? Call us on {phone}. If not, please order again.',
        beingMade:
            'We’re getting your payment ready. This takes a few seconds.',
        cancelled:
            'This order won’t be prepared. You can place the same order again with one click.',
        cancelRequested:
            'This order won’t be prepared. We’re arranging your refund. Questions? Call us on {phone}.',
        confirmedByMail: 'You’ll receive a confirmation by email.',
        confirmedBySms:
            'You’ll receive a text message with a link to this page.',
        failed: 'Your order hasn’t been paid yet, so we’re not preparing it.',
        goneCoupon:
            'You can’t pay for this order: your discount code is no longer available. Please order again.',
        goneDish:
            'You can’t pay for this order: one of the dishes is no longer available. Please order again.',
        gonePoints:
            'You can’t pay for this order: your points are no longer available. Please order again.',
        held: 'We’re holding your pickup time until {time}.',
        justPaid: 'Just paid? Give it a moment.',
        moneyBack: 'This order has been refunded.',
        moneyOnItsWay:
            'This order won’t be prepared. You’ll get {amount} back, usually within a few working days.',
        notConfirmed:
            'You won’t receive a confirmation. This page is your proof, so keep the link.',
        notPickedUp:
            'This order wasn’t picked up. Call us on {phone} if you have any questions.',
        notStarted:
            'We couldn’t start the payment. Try again or choose another payment method. Contact us if it still doesn’t work.',
        open: 'As soon as your payment arrives, we’ll confirm your order on this page.',
        openByMail:
            'As soon as your payment arrives, we’ll email you a confirmation. This usually takes less than a minute.',
        paidAfterTime:
            'Your payment came in, but your pickup time had already passed. Call us on {phone} and we’ll arrange a new time.',
        paidWhenFull:
            'Your payment came in, but your pickup time had filled up in the meantime. We’ll call you to find another one. Prefer your money back? Call us on {phone}.',
        payAtPickup: 'You pay {amount} when you pick up your order.',
        payCash: 'You can pay in cash at pickup.',
        payOn: 'You can continue your payment now.',
        payOnOrCash:
            'Continue your payment, or choose to pay in cash at pickup.',
        pickedUp: 'Enjoy your meal!',
        preparing: 'We’re preparing your order.',
        ready: 'Good news: your order is ready to be picked up. See you soon!',
        received: 'We’ve received your order and we’re getting to work on it.',
        refundFailed:
            'Your refund hasn’t gone through yet. We’re working on it. Questions? Call us on {phone}.',
        stillFree:
            'We’re no longer holding your pickup time, but it’s still free.',
        timeGone:
            'You can’t pay for this order: your pickup time isn’t available. Order again to choose a new time. Already paid? Call us first on {phone}.',
        timeOver:
            'You can’t pay for this order: your pickup time has passed. Order again to choose a new time. Already paid? Call us first on {phone}.',
    },
    titles: {
        cancelled: 'Order cancelled',
        cancelling: 'We’re cancelling your order',
        failed: 'Payment didn’t go through',
        moneyBack: 'Order refunded',
        notConfirmed: 'Payment not confirmed',
        notPaid: 'Not paid',
        notPickedUp: 'Not picked up',
        open: 'Payment not received yet',
        paymentReceived: 'Payment received',
        pickedUp: 'Picked up',
        placed: 'Order placed!',
        ready: 'Ready for pickup',
        waiting: 'Waiting for your payment',
    },
};
