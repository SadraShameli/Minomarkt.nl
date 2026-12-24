<?php

declare(strict_types=1);

namespace App\Profiling;

enum ProfilerResult: string
{
    case Started = 'aan';

    case Stopped = 'uit';

    case Deleted = 'verwijderd';

    case Failed = 'mislukt';

    public function message(): string
    {
        return match ($this) {
            self::Started => __('De meting loopt. Hij gaat vanzelf uit.', 'minomarkt'),
            self::Stopped => __('De meting is uitgezet. De gemaakte metingen blijven staan.', 'minomarkt'),
            self::Deleted => __('Alle metingen zijn verwijderd.', 'minomarkt'),
            self::Failed => __('Dat is niet gelukt. Er is niets aangezet. De reden staat in het foutenlogboek van de server.', 'minomarkt'),
        };
    }
}
