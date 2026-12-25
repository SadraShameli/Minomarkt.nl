<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

final readonly class TermText implements TextPlace
{
    public function __construct(
        private KnownTerm $term,
        private TermField $field,
    ) {
    }

    public function label(): string
    {
        return $this->term->name() . ' ' . $this->field->value;
    }

    public function read(): ?string
    {
        $term = $this->term->find();

        return $term === null ? null : $this->field->of($term);
    }

    public function write(string $text): void
    {
        $term = $this->term->get();
        $result = wp_update_term($term->term_id, $term->taxonomy, [$this->field->value => wp_slash($text)]);
        if (is_wp_error($result)) {
            throw new \RuntimeException(sprintf('"%s" was not saved: %s', $this->label(), $result->get_error_message()));
        }
    }
}
