<?php

declare(strict_types=1);

namespace App\Admin\Screen;

final readonly class ScreenLine
{
    /**
     * @param list<TextSpan> $spans
     */
    public function __construct(
        public array $spans,
        public ?Icon $icon = null,
    ) {
    }

    public static function text(string $text, ?Icon $icon = null): self
    {
        return new self([new TextSpan($text)], $icon);
    }
}
