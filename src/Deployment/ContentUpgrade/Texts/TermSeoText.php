<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

final readonly class TermSeoText implements TextPlace
{
    private const string OPTION = 'wds_taxonomy_meta';

    public function __construct(
        private KnownTerm $term,
        private TermSeoField $field,
    ) {
    }

    public function label(): string
    {
        return $this->term->name() . ' ' . $this->field->value;
    }

    public function read(): ?string
    {
        $term = $this->term->find();
        $text = $term === null ? null : (self::texts()[$term->taxonomy][$term->term_id][$this->field->value] ?? null);

        return is_string($text) ? $text : null;
    }

    public function write(string $text): void
    {
        $term = $this->term->get();
        $texts = self::texts();
        $texts[$term->taxonomy][$term->term_id][$this->field->value] = $text;
        if (!update_option(self::OPTION, $texts)) {
            throw new \RuntimeException(sprintf('"%s" was not saved.', $this->label()));
        }
    }

    /**
     * @return array<string, array<int, array<string, mixed>>>
     */
    private static function texts(): array
    {
        $texts = get_option(self::OPTION, []);

        return is_array($texts) ? $texts : [];
    }
}
