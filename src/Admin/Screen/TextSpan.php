<?php

declare(strict_types=1);

namespace App\Admin\Screen;

final readonly class TextSpan
{
    public function __construct(
        public string $text,
        public TextEmphasis $emphasis = TextEmphasis::Plain,
    ) {
    }

    public static function bold(string $text): self
    {
        return new self($text, TextEmphasis::Bold);
    }

    public static function italic(string $text): self
    {
        return new self($text, TextEmphasis::Italic);
    }

    public static function code(string $text): self
    {
        return new self($text, TextEmphasis::Code);
    }
}
