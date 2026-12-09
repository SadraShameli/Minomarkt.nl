<?php

declare(strict_types=1);

namespace App\Admin\Report;

final readonly class ReportDocument
{
    /** @param list<DocumentLine> $lines */
    public function __construct(
        public DocumentStyle $style,
        public string $brand,
        public string $title,
        public string $subtitle,
        public string $stamp,
        public string $filenameStem,
        public array $lines,
    ) {
    }
}
