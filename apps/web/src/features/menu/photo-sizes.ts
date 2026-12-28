export const PHOTO_SIZES = {
    dishOnOrderPage: [
        '(max-width: 37.4375em) calc(50vw - 41px)',
        '(max-width: 50em) calc(33.4vw - 39px)',
        '(max-width: 62.5em) calc(33.4vw - 49px)',
        '(max-width: 77.5em) calc(33.4vw - 152px)',
        'min(25vw - 122px, 236px)',
    ].join(', '),
    dishInRow: [
        '(max-width: 50em) clamp(83px, 24.1vw, 114px)',
        '(max-width: 62.5em) calc(33.4vw - 50px)',
        '(max-width: 77.5em) calc(25vw - 46px)',
        'min(20vw - 43px, 243px)',
    ].join(', '),
    dishInRowOfFour: [
        '(max-width: 50em) clamp(83px, 24.1vw, 114px)',
        '(max-width: 62.5em) calc(50vw - 60px)',
        'min(25vw - 46px, 312px)',
    ].join(', '),
    packageTileBig: [
        '(max-width: 50em) calc(100vw - 40px)',
        '(max-width: 74.9375em) calc(100vw - 96px)',
        'min(50vw - 68px, 648px)',
    ].join(', '),
    packageTileFull: [
        '(max-width: 50em) calc(100vw - 40px)',
        'min(56vw - 54px, 748px)',
    ].join(', '),
    packageTileSlim: [
        '(max-width: 19.375em) calc(100vw - 40px)',
        '(max-width: 50em) calc(50vw - 32px)',
        '(max-width: 74.9375em) calc(50vw - 68px)',
        'min(25vw - 54px, 304px)',
    ].join(', '),
    packageTileWide: [
        '(max-width: 19.375em) calc(100vw - 40px)',
        '(max-width: 50em) calc(50vw - 32px)',
        '(max-width: 74.9375em) calc(50vw - 68px)',
        'min(23.5vw - 32px, 305px)',
    ].join(', '),
    packageInRow: [
        '(max-width: 29.9375em) calc(90.1vw - 50px)',
        '(max-width: 50em) calc(66.7vw - 45px)',
        '(max-width: 68.6875em) calc(43.5vw - 64px)',
        'min(35.8vw - 61px, 490px)',
    ].join(', '),
    packageInRowOfOne: '(max-width: 50em) calc(100vw - 60px), min(44vw, 500px)',
    packageInRowOfTwo: [
        '(max-width: 29.9375em) calc(90.1vw - 50px)',
        '(max-width: 50em) calc(66.7vw - 45px)',
        'min(50vw - 64px, 642px)',
    ].join(', '),
    packageCardDish: '(max-width: 50em) 52px, 58px',
    categoryInList: '34px',
    orderPageAbout: '(max-width: 50em) calc(100vw - 40px), 540px',
    dishWindow: '460px',
    dishWindowSmall: '112px',
    packageWindowStep: '(max-width: 50em) 56px, 64px',
    packageWindowRest: '52px',
    packageWindowSmall: '(max-width: 73.75em) 96px, 150px',
    dishPage: [
        '(max-width: 50em) calc(100vw - 40px)',
        '(max-width: 93.125em) 47vw',
        '700px',
    ].join(', '),
    dishPageSmall: '72px',
    packagePage: [
        '(max-width: 50em) calc(100vw - 40px)',
        '(max-width: 93.125em) 47vw',
        '700px',
    ].join(', '),
    packagePageDish: '(max-width: 50em) 82px, 142px',
} as const;

export type PhotoPlace = keyof typeof PHOTO_SIZES;
