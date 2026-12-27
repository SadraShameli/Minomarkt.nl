import type { Translated } from '@minomarkt/shared/translated';

import type { menuBoard as source } from '~/lib/i18n/messages/nl/menu-board';

export const menuBoard: Translated<typeof source> = {
    add: {
        all:
            '{count, plural, =2 {Add both to the receipt} one {Add to the receipt} other {Add all {count} to the receipt}}',
        page: 'Only this page',
        screen: 'Only this screen',
    },
    contents: {
        only: 'Only {names}.',
        whole: 'The whole menu is on it.',
    },
    count: {
        both: '{screens} and {pages}',
        pages: '{count, plural, one {{count} page} other {{count} pages}}',
        screens:
            '{count, plural, one {{count} screen} other {{count} screens}}',
    },
    download: {
        all: 'Download all ({count})',
        allShort: 'All ({count})',
        busy: 'One moment, {done} of {count} ready',
        close: 'Close',
        done: '{name} has been downloaded.',
        doneMany:
            '{count, plural, one {{count} file} other {{count} files}} downloaded, together in {name}.',
        failed: 'Not everything worked',
        notMade: 'The screen could not be made into a file.',
        pages:
            'Download {count, plural, one {{count} page} other {{count} pages}}',
        retry: 'Try again',
        screens:
            'Download {count, plural, one {{count} screen} other {{count} screens}}',
        signIn: 'Sign in to download',
        signInShort: 'Sign in',
        some: 'Download {count}',
        stop: 'Stop',
        stopped: 'Stopped, nothing was downloaded.',
    },
    empty: 'There are no designs ready right now.',
    failed: 'The menu could not be loaded.',
    faults: {
        line: '{screens}: {reason}',
        offline: 'there is no internet.',
        other: 'the file could not be made.',
        photo: 'a photo doesn’t load.',
        photoOf: 'the photo of {photo} doesn’t load.',
        signedOut: 'you are no longer signed in. Refresh the page.',
    },
    files: {
        both: '{first} and {last}',
        ofKind: '{count} {kind}',
    },
    groups: {
        fold: 'To fold',
        print: 'To print',
        tv: 'For the TV',
    },
    introduction:
        'Choose a design and download it for the TV or the printer. Always with today’s prices.',
    jump: 'Go to',
    next: 'Next of {design}',
    onReceipt: 'On the receipt',
    position: '{place} of {count}',
    previous: 'Previous of {design}',
    receipt: {
        again: 'Same as last time',
        clear: 'Clear the receipt',
        cleared: 'Receipt cleared',
        count: '{count} chosen',
        empty: 'empty',
        formats: 'Print as',
        hint:
            'Still empty. Choose "{button}" at a design, or download everything at once.',
        remove: 'Take {name} off the receipt',
        removed: '{name} taken off the receipt',
        title: 'Your receipt',
    },
    remove: {
        all: 'Take off the receipt',
        page: 'Remove this page',
        screen: 'Remove this screen',
    },
    share: {
        pages:
            '{chosen} of {count, plural, one {{count} page} other {{count} pages}}',
        screens:
            '{chosen} of {count, plural, one {{count} screen} other {{count} screens}}',
        wholePages:
            '{count, plural, one {{count} page} other {all {count} pages}}',
        wholeScreens:
            '{count, plural, one {{count} screen} other {all {count} screens}}',
    },
    size: '<part>{count},</part> <part>{size}</part>',
    sizes: {
        a4Folded: 'A4 folded',
        a4Portrait: 'A4 portrait',
        a5Portrait: 'A5 portrait',
        tv: '1920 × 1080',
    },
    theme: {
        dark: 'Dark',
        light: 'Light',
        title: 'Background',
    },
    title: 'Menu for TV and print',
    view: 'View {screen}',
    withoutScripts:
        'This page needs JavaScript for the menus. Turn it on and try again.',
};
