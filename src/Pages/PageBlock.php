<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\HtmlText;

/**
 * @phpstan-type ParsedBlock array{blockName: string|null, attrs: array<string, mixed>, innerBlocks: array<array<string, mixed>>, innerHTML: string, innerContent: array<string|null>}
 */
final readonly class PageBlock extends FieldReader
{
    private const string PREFIX = 'acf/block-';

    private const string ANCHOR_FIELD = 'layout_anchor';

    private const string LINK_FIELD = 'button_link';

    /** @var list<string> */
    private const array TEXT_BLOCKS = ['', 'core/paragraph'];

    public string $name;

    /**
     * @param ParsedBlock $source
     */
    public function __construct(private array $source)
    {
        $name = (string) $source['blockName'];
        $data = $source['attrs']['data'] ?? [];
        $this->name = str_starts_with($name, self::PREFIX) ? substr($name, strlen(self::PREFIX)) : $name;
        parent::__construct(is_array($data) ? $data : []);
    }

    public static function rendered(string $name, string $blockId): self
    {
        return new self(['blockName' => $name, 'attrs' => ['data' => acf_get_meta($blockId) ?? []], 'innerBlocks' => [], 'innerHTML' => '', 'innerContent' => []]);
    }

    public function isEmpty(): bool
    {
        return in_array($this->name, self::TEXT_BLOCKS, true) && HtmlText::plain($this->source['innerHTML']) === '';
    }

    public function anchor(): string
    {
        return $this->text(self::ANCHOR_FIELD);
    }

    public function linksTo(string $path): bool
    {
        return trim((string) wp_parse_url($this->link(self::LINK_FIELD)->url, PHP_URL_PATH), '/') === $path;
    }

    public function render(): string
    {
        return do_shortcode(render_block($this->source));
    }
}
