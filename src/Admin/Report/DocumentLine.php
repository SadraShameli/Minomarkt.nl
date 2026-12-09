<?php

declare(strict_types=1);

namespace App\Admin\Report;

final readonly class DocumentLine
{
    public function __construct(
        public string $text,
        public DocumentLineKind $kind = DocumentLineKind::Text,
        public string $amount = '',
    ) {
    }
}
