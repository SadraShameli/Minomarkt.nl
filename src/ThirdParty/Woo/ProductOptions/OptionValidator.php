<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

use App\Helpers\AllergenConflict;

final class OptionValidator
{
    public function __construct(private readonly OptionGroupRegistry $registry)
    {
    }

    /**
     * @param array<string, mixed> $rawSelections
     * @return array{
     *     valid: bool,
     *     errors: array<int, string>,
     *     normalized: array<int, array{group: string, groupLabel: string, slug: string, label: string, priceDelta: float}>
     * }
     */
    public function validate(int $productId, array $rawSelections): array
    {
        $groups = $this->registry->getForProduct($productId);
        /** @var array<int, array<int, string>> $groupErrors */
        $groupErrors = [];
        /** @var array<int, array<int, ResolvedOption>> $groupOptions */
        $groupOptions = [];

        foreach ($groups as $index => $group) {
            $groupErrors[$index] = [];
            $groupOptions[$index] = [];
            $rawForGroup = $rawSelections[$group->key] ?? null;
            if (($rawForGroup !== null && !is_scalar($rawForGroup) && !is_array($rawForGroup))
                || (is_array($rawForGroup) && array_any($rawForGroup, static fn (mixed $value): bool => $value !== null && !is_scalar($value)))
            ) {
                $groupErrors[$index][] = sprintf(__('Ongeldige keuze voor: %s', 'minomarkt'), $group->label);

                continue;
            }
            $slugs = $this->normalizeRaw($rawForGroup);

            if ($group->selectionType === SelectionType::Single && count($slugs) > 1) {
                $slugs = [reset($slugs)];
            }

            if ($group->isRequired && $slugs === []) {
                $groupErrors[$index][] = sprintf(__('Maak een keuze voor: %s', 'minomarkt'), $group->label);
                continue;
            }

            $effectiveMin = max($group->isRequired ? 1 : 0, $group->minSelections);
            if ($slugs !== [] && count($slugs) < $effectiveMin) {
                $groupErrors[$index][] = sprintf(__('Selecteer minimaal %1$d optie(s) voor: %2$s', 'minomarkt'), $effectiveMin, $group->label);
                continue;
            }

            if ($group->maxSelections > 0 && count($slugs) > $group->maxSelections) {
                $groupErrors[$index][] = sprintf(__('Selecteer maximaal %1$d optie(s) voor: %2$s', 'minomarkt'), $group->maxSelections, $group->label);
                continue;
            }

            foreach ($slugs as $slug) {
                $option = $this->findAvailableOption($group, $slug);
                if ($option === null) {
                    $groupErrors[$index][] = sprintf(__('Optie niet beschikbaar in: %s', 'minomarkt'), $group->label);
                    continue;
                }

                $conflicts = AllergenConflict::namesFor(AllergenConflict::conflictingIds($option->allergenIds));
                if ($conflicts !== []) {
                    $groupErrors[$index][] = sprintf(
                        /* translators: 1: option label, 2: comma-separated allergens */
                        __('%1$s bevat allergenen die je wilt vermijden: %2$s.', 'minomarkt'),
                        $option->label,
                        implode(', ', $conflicts),
                    );
                    continue;
                }

                $groupOptions[$index][] = $option;
            }
        }

        $visible = $this->visibleIndexes($groups, $groupOptions);
        $errors = [];
        $normalized = [];

        foreach ($groups as $index => $group) {
            if (!isset($visible[$index])) {
                continue;
            }

            $errors = array_merge($errors, $groupErrors[$index] ?? []);
            foreach ($groupOptions[$index] ?? [] as $option) {
                $normalized[] = $option->toCartSelection($group);
            }
        }

        return [
            'valid' => $errors === [],
            'errors' => $errors,
            'normalized' => $normalized,
        ];
    }

    /**
     * @param array<int, ResolvedOptionGroup> $groups
     * @param array<int, array<int, ResolvedOption>> $groupOptions
     * @return array<int, true>
     */
    private function visibleIndexes(array $groups, array $groupOptions): array
    {
        $visible = [];
        /** @var array<string, array<int, string>> $visibleSlugs */
        $visibleSlugs = [];

        do {
            $grown = false;
            foreach ($groups as $index => $group) {
                if (isset($visible[$index]) || !$this->isVisible($group, $visibleSlugs)) {
                    continue;
                }

                $visible[$index] = true;
                $grown = true;
                foreach ($groupOptions[$index] ?? [] as $option) {
                    $visibleSlugs[$group->key][] = $option->slug;
                }
            }
        } while ($grown);

        return $visible;
    }

    /**
     * @param array<string, array<int, string>> $validatedSlugs
     */
    private function isVisible(ResolvedOptionGroup $group, array $validatedSlugs): bool
    {
        $condition = $group->condition;
        if ($condition === null) {
            return true;
        }

        return $condition->matches($validatedSlugs[$condition->groupKey] ?? []);
    }

    private function findAvailableOption(ResolvedOptionGroup $group, string $slug): ?ResolvedOption
    {
        foreach ($group->options as $option) {
            if ($option->slug === $slug && $option->available) {
                return $option;
            }
        }

        return null;
    }

    /**
     * @return array<int, string>
     */
    private function normalizeRaw(mixed $raw): array
    {
        if ($raw === null || $raw === '') {
            return [];
        }

        if (is_array($raw)) {
            $out = [];
            foreach ($raw as $value) {
                $slug = sanitize_title((string) $value);
                if ($slug !== '') {
                    $out[] = $slug;
                }
            }

            return array_values(array_unique($out));
        }

        $slug = sanitize_title((string) $raw);

        return $slug === '' ? [] : [$slug];
    }
}
