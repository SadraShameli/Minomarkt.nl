<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Reading;

use App\Helpers\HtmlText;

final readonly class MailBlock
{
    /**
     * @param array<string, string> $context
     * @param list<MailRow> $rows
     * @param list<string> $items
     */
    private function __construct(
        public MailPart $part,
        private array $context = [],
        private array $rows = [],
        private array $items = [],
    ) {
    }

    public static function text(string $html): self
    {
        return new self(MailPart::Text, ['html' => $html]);
    }

    public static function heading(string $text): self
    {
        return new self(MailPart::Heading, ['html' => esc_html($text)]);
    }

    public static function subheading(string $text): self
    {
        return new self(MailPart::Subheading, ['text' => $text]);
    }

    public static function link(string $url, string $label): self
    {
        return new self(MailPart::Link, ['url' => $url, 'label' => $label]);
    }

    public static function button(string $url, string $label): self
    {
        return new self(MailPart::Button, ['url' => $url, 'label' => $label]);
    }

    public static function row(string $label, string $value): self
    {
        return new self(MailPart::Rows, rows: [new MailRow($label, $value)]);
    }

    public static function item(string $html): self
    {
        return new self(MailPart::Items, items: [$html]);
    }

    public static function branded(string $html): self
    {
        return new self(MailPart::Branded, ['html' => $html]);
    }

    public function joins(self $next): bool
    {
        return $this->part === $next->part && in_array($this->part, [MailPart::Rows, MailPart::Items], true);
    }

    public function with(self $next): self
    {
        return new self($this->part, [], [...$this->rows, ...$next->rows], [...$this->items, ...$next->items]);
    }

    public function asButton(): self
    {
        return new self(MailPart::Button, $this->context);
    }

    public function isLabelledLink(): bool
    {
        return $this->part === MailPart::Link && ($this->context['label'] ?? '') !== MailLink::shortUrl($this->context['url'] ?? '');
    }

    /**
     * @return array<string, mixed>
     */
    public function context(): array
    {
        return $this->context + ['rows' => $this->rows, 'items' => $this->items];
    }

    public function plain(): string
    {
        return HtmlText::plain(match ($this->part) {
            MailPart::Text => $this->context['html'] ?? '',
            MailPart::Rows => implode(' ', array_map(static fn (MailRow $row): string => $row->label . ' ' . $row->value, $this->rows)),
            MailPart::Items => implode(' ', $this->items),
            default => '',
        });
    }
}
