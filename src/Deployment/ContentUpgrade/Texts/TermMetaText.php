<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

final readonly class TermMetaText implements TextPlace
{
    public function __construct(
        private KnownTerm $term,
        private string $key,
    ) {
    }

    public function label(): string
    {
        return $this->term->name() . ' ' . $this->key;
    }

    public function read(): ?string
    {
        $term = $this->term->find();
        $text = $term === null ? null : get_term_meta($term->term_id, $this->key, true);

        return is_string($text) ? $text : null;
    }

    public function write(string $text): void
    {
        $result = update_term_meta($this->term->get()->term_id, $this->key, wp_slash($text));
        if ($result === false || is_wp_error($result)) {
            throw new \RuntimeException(sprintf('"%s" was not saved.', $this->label()));
        }
    }
}
