<?php

declare(strict_types=1);

namespace App\Admin\Screen;

final readonly class ScreenSection
{
    /**
     * @param list<ScreenLine> $lines
     */
    public function __construct(
        public ?string $heading,
        public array $lines,
        public bool $expandable = false,
    ) {
    }
}
