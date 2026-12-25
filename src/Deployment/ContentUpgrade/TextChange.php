<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Helpers\HtmlText;

final readonly class TextChange
{
    private const string SECTION_END = '</details>';

    private const int SHOWN_LENGTH = 110;

    public function __construct(
        public TextPlace $place,
        private string $old,
        private string $new,
        private string $section = '',
    ) {
        if (str_contains($new, $old)) {
            throw new \LogicException(sprintf('The new text still holds the old text "%s".', $old));
        }
    }

    public static function content(string $old, string $new, string $section = ''): self
    {
        return new self(TextPlace::Content, $old, $new, $section);
    }

    public static function block(string $old, string $new): self
    {
        return new self(TextPlace::BlockField, $old, $new);
    }

    public static function searchTitle(string $old, string $new): self
    {
        return new self(TextPlace::SearchTitle, $old, $new);
    }

    public static function searchDescription(string $old, string $new): self
    {
        return new self(TextPlace::SearchDescription, $old, $new);
    }

    public function applyTo(string $text): string
    {
        $old = $this->place->stored($this->old);
        $new = $this->place->stored($this->new);
        if ($this->section === '') {
            return str_replace($old, $new, $text);
        }

        $start = strpos($text, $this->section);
        $end = $start === false ? false : strpos($text, self::SECTION_END, $start);
        if ($start === false || $end === false) {
            return $text;
        }

        return substr_replace($text, str_replace($old, $new, substr($text, $start, $end - $start)), $start, $end - $start);
    }

    public function summary(): string
    {
        $old = HtmlText::plain($this->old);
        $new = HtmlText::plain($this->new);
        $isSameWording = $old === $new;

        return sprintf(
            __('"%1$s" wordt "%2$s"', 'minomarkt'),
            self::shown($isSameWording ? $this->old : $old),
            self::shown($isSameWording ? $this->new : $new),
        );
    }

    private static function shown(string $text): string
    {
        return mb_strimwidth($text, 0, self::SHOWN_LENGTH, '…');
    }
}
