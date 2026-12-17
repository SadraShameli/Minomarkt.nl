<?php

declare(strict_types=1);

namespace App\Analytics;

final class AnalyticsUnavailable extends \RuntimeException
{
    public static function notConfigured(string $setting): self
    {
        return new self(sprintf(__('Stel %s in onder Algemeen, Google, Rapportcijfers.', 'minomarkt'), $setting));
    }

    public static function incomplete(): self
    {
        return new self(__('De bron heeft deze periode nog niet volledig verwerkt.', 'minomarkt'));
    }

    public static function noData(): self
    {
        return new self(__('De bron gaf geen recente cijfers terug.', 'minomarkt'));
    }
}
