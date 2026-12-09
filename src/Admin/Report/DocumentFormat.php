<?php

declare(strict_types=1);

namespace App\Admin\Report;

enum DocumentFormat: string
{
    case Pdf = 'pdf';

    case Png = 'png';

    public function label(): string
    {
        return match ($this) {
            self::Pdf => __('Download PDF', 'minomarkt'),
            self::Png => __('Download PNG', 'minomarkt'),
        };
    }

    public function mimeType(): string
    {
        return match ($this) {
            self::Pdf => 'application/pdf',
            self::Png => 'image/png',
        };
    }
}
