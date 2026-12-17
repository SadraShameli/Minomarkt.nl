<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Schema\FaqSchema;
use App\ServiceArea\AreaHub;
use App\ServiceArea\AreaKind;
use App\ServiceArea\AreaNarrative;
use App\ServiceArea\AreaQuestion;
use App\ServiceArea\AreaSection;
use App\ServiceArea\ServiceArea;
use App\ServiceArea\ServiceAreaDirectory;
use App\ServiceArea\ShopFact;
use App\ServiceArea\ShopFacts;
use App\ServiceArea\TravelMode;

final class ServiceAreaContext
{
    private const int MAP_ZOOM = 16;

    /**
     * @return array<string, mixed>
     */
    public static function build(ServiceArea $area): array
    {
        $narrative = new AreaNarrative($area);
        $neighbours = ServiceAreaDirectory::nearest($area, AreaNarrative::NEIGHBOUR_COUNT);

        return [
            'hero' => self::hero($narrative->eyebrow(), $narrative->heading(), $narrative->intro(), $area->imageId),
            'facts' => [
                'title' => sprintf(__('Van %1$s naar %2$s', 'minomarkt'), $area->name, ShopFacts::locality()),
                'items' => self::factItems($area),
                'paragraphs' => array_values(array_filter([
                    $narrative->locationSentence(),
                    $narrative->residentsSentence(),
                    $narrative->neighboursSentence($neighbours),
                    ShopFacts::pickupWindow(),
                ])),
            ],
            'products' => self::products($area->productIds, sprintf(__('Onze favorieten om af te halen in %s', 'minomarkt'), $area->name)),
            'steps' => PickupSteps::block(),
            'map' => self::map(sprintf(__('Zo vind je ons vanuit %s', 'minomarkt'), $area->name)),
            'nearby' => self::section(new AreaSection(sprintf(__('Ook in de buurt van %s', 'minomarkt'), $area->name), '', $neighbours, true), BlockSpacing::VERTICAL),
            'faq' => self::faq(sprintf(__('Vragen over afhalen in %s', 'minomarkt'), $area->name), $narrative->questions()),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function hub(): array
    {
        $groups = [];
        foreach (AreaKind::cases() as $kind) {
            $areas = ServiceAreaDirectory::ofKind($kind);
            if ($areas !== []) {
                $groups[] = self::section(new AreaSection($kind->groupHeading(ShopFacts::city()), '', $areas, false), BlockSpacing::VERTICAL);
            }
        }

        return [
            'hero' => self::hero(ShopFacts::name(), AreaHub::documentTitle(), AreaHub::intro(), 0),
            'groups' => $groups,
            'steps' => PickupSteps::block(),
            'map' => self::map(sprintf(__('%1$s in %2$s', 'minomarkt'), ShopFacts::name(), ShopFacts::locality())),
            'faq' => self::faq(__('Veelgestelde vragen over afhalen', 'minomarkt'), AreaHub::questions()),
        ];
    }

    /**
     * @param array<array-key, mixed>|null $layout
     * @return array<string, mixed>
     */
    public static function section(AreaSection $section, ?array $layout): array
    {
        $hubUrl = AreaHub::url();
        $button = $section->linksToHub && $hubUrl !== '' ? new Button(__('Alle wijken en plaatsen', 'minomarkt'), $hubUrl, ButtonType::Link) : null;

        return [
            'fields' => ['title' => $section->title, 'description' => $section->description, 'button' => $button?->toContext()],
            'areas' => array_map(self::areaRow(...), $section->areas),
            'blockLayout' => $layout,
        ];
    }

    /**
     * @return array{name: string, url: string, kind: string, distance: string, travel: string}
     */
    private static function areaRow(ServiceArea $area): array
    {
        $distance = $area->distanceKm;

        return [
            'name' => $area->name,
            'url' => $area->url,
            'kind' => $area->kind->label(),
            'distance' => $distance === null ? '' : AreaNarrative::distanceLabel($distance),
            'travel' => $distance === null ? '' : sprintf(__('± %1$d min %2$s', 'minomarkt'), TravelMode::Car->minutes($distance), TravelMode::Car->phrase()),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function hero(string $eyebrow, string $title, string $description, int $imageId): array
    {
        return array_merge(
            [
                'fields' => [
                    'eyebrow' => $eyebrow,
                    'title' => $title,
                    'description' => $description,
                    'compact' => true,
                    'buttons' => [['button' => (new Button(__('Bekijk het menu', 'minomarkt'), ShopFacts::menuUrl()))->toContext()]],
                ],
                'blockLayout' => BlockSpacing::VERTICAL,
                'pickupNote' => OptionsRepository::instance()->shopping()->showsPickupNote(),
            ],
            HeroImage::context($imageId > 0 ? $imageId : HomepageHero::imageId(), true),
        );
    }

    /**
     * @return list<array{label: string, value: string}>
     */
    private static function factItems(ServiceArea $area): array
    {
        $facts = [];
        if ($area->distanceKm !== null) {
            $facts[] = new ShopFact(__('Afstand hemelsbreed', 'minomarkt'), AreaNarrative::distanceLabel($area->distanceKm));
            foreach (TravelMode::cases() as $mode) {
                $facts[] = new ShopFact($mode->label(), sprintf(__('± %d min', 'minomarkt'), $mode->minutes($area->distanceKm)));
            }
        }

        if ($area->residents !== null) {
            $facts[] = new ShopFact(__('Inwoners', 'minomarkt'), number_format_i18n($area->residents));
        }

        if ($area->municipality !== '') {
            $facts[] = new ShopFact(__('Gemeente', 'minomarkt'), $area->municipality);
        }

        return array_map(static fn (ShopFact $fact): array => $fact->toContext(), $facts);
    }

    /**
     * @param list<int> $productIds
     * @return array<string, mixed>
     */
    private static function products(array $productIds, string $title): array
    {
        return [
            'fields' => [
                'title' => $title,
                'description' => __('Bestel online, kies je afhaalmoment en haal je eten warm op.', 'minomarkt'),
                'button' => (new Button(__('Bekijk alle gerechten', 'minomarkt'), ShopFacts::shopUrl(), ButtonType::Link))->toContext(),
            ],
            'productCards' => ProductSelection::build($productIds),
            'compactProducts' => true,
            'blockLayout' => null,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function map(string $title): array
    {
        return [
            'fields' => [
                'title' => $title,
                'description' => sprintf(__('Je vindt ons in %s.', 'minomarkt'), ShopFacts::location()),
                'show_content' => true,
                'show_directions' => true,
                'show_contact' => true,
                'show_address' => true,
                'show_phone' => true,
                'show_opening_times' => true,
                'show_map' => true,
                'require_cookie_consent' => false,
                'zoom' => self::MAP_ZOOM,
            ],
            'blockLayout' => BlockSpacing::VERTICAL,
        ];
    }

    /**
     * @param list<AreaQuestion> $questions
     * @return array<string, mixed>
     */
    private static function faq(string $title, array $questions): array
    {
        $items = array_map(static fn (AreaQuestion $question): array => $question->toAccordionItem(), $questions);

        return [
            'fields' => ['title' => $title],
            'items' => $items,
            'schema' => FaqSchema::build($items),
            'blockLayout' => BlockSpacing::VERTICAL,
        ];
    }
}
