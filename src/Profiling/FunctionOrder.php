<?php

declare(strict_types=1);

namespace App\Profiling;

enum FunctionOrder: string
{
    case Own = 'own';

    case Total = 'total';

    case Calls = 'calls';

    public function value(FunctionTotals $function): float
    {
        return match ($this) {
            self::Own => $function->ownMs,
            self::Total => $function->totalMs,
            self::Calls => $function->calls ?? 0.0,
        };
    }

    public function title(): string
    {
        return match ($this) {
            self::Own => __('Eigen tijd per aanvraag', 'minomarkt'),
            self::Total => __('Totale tijd per aanvraag, met alles wat de functie aanroept', 'minomarkt'),
            self::Calls => __('Aantal aanroepen per aanvraag', 'minomarkt'),
        };
    }
}
