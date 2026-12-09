<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Payload;

use App\ThirdParty\Google\Payload\GooglePayload;
use App\ThirdParty\Google\BusinessProfile\MenuValidationFailed;

final readonly class FoodMenu extends GooglePayload
{
    /**
     * @param non-empty-list<FoodMenuSection> $sections
     */
    public function __construct(public MenuLabel $label, public string $sourceUrl, public array $sections)
    {
        if ($sections === [] || filter_var($sourceUrl, FILTER_VALIDATE_URL) === false) {
            throw new MenuValidationFailed('de menukaart is leeg of heeft geen geldige bron-URL.');
        }
    }

    public function itemCount(): int
    {
        return array_sum(array_map(static fn (FoodMenuSection $section): int => count($section->items), $this->sections));
    }

    /**
     * @return array{labels: list<MenuLabel>, sourceUrl: string, sections: non-empty-list<FoodMenuSection>}
     */
    public function jsonSerialize(): array
    {
        return ['labels' => [$this->label], 'sourceUrl' => $this->sourceUrl, 'sections' => $this->sections];
    }
}
