<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\ReviewRequest;

use App\Pages\Drawing;
use App\Pages\NoticeFace;

enum ReviewOptOutState: string
{
    /** @var array<string, string> */
    private const array LINE_BREAKS = [
        'Afmelden voor' => "Afmelden\u{00A0}voor",
        'beoordelingsverzoeken' => "beoordelings\u{00AD}verzoeken",
    ];

    case Confirm = 'confirm';
    case Done = 'done';
    case Failed = 'failed';

    public function face(): NoticeFace
    {
        return match ($this) {
            self::Confirm => new NoticeFace(
                strtr(__('Afmelden voor beoordelingsverzoeken', 'minomarkt'), self::LINE_BREAKS),
                __('Wil je geen beoordelingsverzoeken meer van ons ontvangen? Berichten over je bestellingen blijf je gewoon ontvangen.', 'minomarkt'),
                Drawing::Review,
            ),
            self::Done => new NoticeFace(
                __('Je bent afgemeld', 'minomarkt'),
                __('We sturen je geen beoordelingsverzoeken meer. Berichten over je bestellingen blijf je gewoon ontvangen.', 'minomarkt'),
                Drawing::ReviewDone,
            ),
            self::Failed => new NoticeFace(
                __('Afmelden niet gelukt', 'minomarkt'),
                __('Deze afmeldlink werkt niet. Neem contact met ons op, dan melden we je voor je af.', 'minomarkt'),
                Drawing::ReviewFailed,
            ),
        };
    }

    public function documentTitle(): string
    {
        return strtr($this->face()->title, array_flip(self::LINE_BREAKS));
    }
}
