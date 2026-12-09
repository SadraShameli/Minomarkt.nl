<?php

declare(strict_types=1);

namespace App\Admin\Screen;

final readonly class ChatSummary
{
    /**
     * @param list<TextSpan> $spans
     */
    private function __construct(public array $spans)
    {
    }

    public static function of(string $text): self
    {
        return new self([new TextSpan($text)]);
    }

    /**
     * @param list<TextSpan> $spans
     */
    public static function spans(array $spans): self
    {
        return new self($spans);
    }

    public function plainText(): string
    {
        return implode('', array_map(static fn (TextSpan $span): string => $span->text, $this->spans));
    }
}
