<?php

declare(strict_types=1);

namespace App\Forms;

use App\Forms\Definition\CateringForm;
use App\Forms\Definition\ContactForm;
use App\Forms\Definition\FormDefinition;
use App\Forms\Definition\NewsletterForm;

enum FormKind: int
{
    case Catering = 1;
    case Contact = 2;
    case Newsletter = 3;

    public function title(): string
    {
        return match ($this) {
            self::Catering => __('Cateringaanvraag', 'minomarkt'),
            self::Contact => __('Contact', 'minomarkt'),
            self::Newsletter => __('Nieuwsbrief', 'minomarkt'),
        };
    }

    public function definition(): FormDefinition
    {
        return match ($this) {
            self::Catering => new CateringForm(),
            self::Contact => new ContactForm(),
            self::Newsletter => new NewsletterForm(),
        };
    }

    /**
     * @return list<FormField>
     */
    public function storedFields(): array
    {
        $definition = $this->definition();
        $fields = [...$definition->fields(), ...$definition->formerFields()];
        usort($fields, static fn (FormField $first, FormField $second): int => $first->id <=> $second->id);

        return $fields;
    }

    public static function fromField(mixed $value): ?self
    {
        return is_numeric($value) ? self::tryFrom((int) $value) : null;
    }

    /**
     * @return list<array<int, string>>
     */
    public static function choices(): array
    {
        return array_map(static fn (self $kind): array => [$kind->value => $kind->title()], self::cases());
    }
}
