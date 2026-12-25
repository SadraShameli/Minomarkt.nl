<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\Helpers\HtmlText;

final readonly class TextChange
{
    private const string SECTION_END = '</details>';

    private const int SHOWN_LENGTH = 110;

    private function __construct(
        public TextPlace $place,
        private string $old,
        private string $new,
        private TextMatch $match,
        private string $section = '',
    ) {
        if ($match !== TextMatch::Whole && str_contains($new, $old)) {
            throw new \LogicException(sprintf('The new text still holds the old text "%s".', $old));
        }
    }

    public static function whole(TextPlace $place, string $old, string $new): self
    {
        return new self($place, $old, $new, TextMatch::Whole);
    }

    public static function part(TextPlace $place, string $old, string $new): self
    {
        return new self($place, $old, $new, TextMatch::Part);
    }

    public static function word(TextPlace $place, string $old, string $new): self
    {
        return new self($place, $old, $new, TextMatch::Word);
    }

    public static function blockField(TextPlace $place, string $old, string $new): self
    {
        return new self($place, $old, $new, TextMatch::BlockField);
    }

    public static function inSection(TextPlace $place, string $section, string $old, string $new): self
    {
        return new self($place, $old, $new, TextMatch::Part, $section);
    }

    public function applyTo(string $text): string
    {
        if ($this->section === '') {
            return $this->match->replace($text, $this->old, $this->new);
        }

        $start = strpos($text, $this->section);
        $end = $start === false ? false : strpos($text, self::SECTION_END, $start);
        if ($start === false || $end === false) {
            return $text;
        }

        $length = $end - $start;

        return substr_replace($text, $this->match->replace(substr($text, $start, $length), $this->old, $this->new), $start, $length);
    }

    public function describe(): string
    {
        $old = HtmlText::plain($this->old);
        $new = HtmlText::plain($this->new);
        $isSameWording = $old === $new;

        return sprintf(
            __('%1$s: "%2$s" wordt "%3$s"', 'minomarkt'),
            $this->place->label(),
            self::shown($isSameWording ? $this->old : $old),
            self::shown($isSameWording ? $this->new : $new),
        );
    }

    private static function shown(string $text): string
    {
        return mb_strimwidth($text, 0, self::SHOWN_LENGTH, '…');
    }
}
