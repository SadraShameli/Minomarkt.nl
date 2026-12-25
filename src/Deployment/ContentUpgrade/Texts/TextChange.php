<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

final readonly class TextChange
{
    private function __construct(
        private TextPlace $place,
        private string $old,
        private string $new,
        private TextMatch $match,
    ) {
    }

    public static function whole(TextPlace $place, string $old, string $new): self
    {
        return new self($place, $old, $new, TextMatch::Whole);
    }

    public static function part(TextPlace $place, string $old, string $new): self
    {
        return new self($place, $old, $new, TextMatch::Part);
    }

    public function isPending(): bool
    {
        $text = $this->place->read();

        return $text !== null && match ($this->match) {
            TextMatch::Whole => $text === $this->old,
            TextMatch::Part => str_contains($text, $this->old),
        };
    }

    public function run(): void
    {
        $text = $this->place->read();
        if ($text !== null && $this->isPending()) {
            $this->place->write(str_replace($this->old, $this->new, $text));
        }
    }

    public function describe(): string
    {
        return sprintf('%s: "%s" => "%s"', $this->place->label(), $this->old, $this->new);
    }
}
