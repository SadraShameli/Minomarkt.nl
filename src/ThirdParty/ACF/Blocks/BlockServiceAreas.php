<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Helpers\ServiceAreaContext;
use App\ServiceArea\AreaKind;
use App\ServiceArea\AreaSection;
use App\ServiceArea\ServiceAreaDirectory;
use App\ThirdParty\ACF\Base\BaseBlock;
use Timber\Timber;

final class BlockServiceAreas extends BaseBlock
{
    private const string FIELD_FILTER = 'areas_filter';

    private const string FIELD_LIMIT = 'limit';

    private const string FIELD_HUB_BUTTON = 'show_hub_button';

    private const string ALL_KINDS = 'all';

    public static string $blockName = 'service-areas';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Service Areas';

    public static string $blockIcon = 'location';

    public static array $blockKeywords = ['afhalen', 'wijken', 'plaatsen', 'seo'];

    protected function renderCallback(array $context, array $fields, array $block, string $content = '', bool $is_preview = true): void
    {
        $kind = AreaKind::tryFrom((string) ($fields[self::FIELD_FILTER] ?? self::ALL_KINDS));
        $areas = $kind === null ? ServiceAreaDirectory::all() : ServiceAreaDirectory::ofKind($kind);

        $limit = (int) ($fields[self::FIELD_LIMIT] ?? 0);
        if ($limit > 0) {
            $areas = array_slice($areas, 0, $limit);
        }

        if ($areas === []) {
            return;
        }

        $section = new AreaSection(
            (string) ($fields['title'] ?? ''),
            (string) ($fields['description'] ?? ''),
            $areas,
            !empty($fields[self::FIELD_HUB_BUTTON]),
        );
        $layout = is_array($context['blockLayout'] ?? null) ? $context['blockLayout'] : null;

        Timber::render('blocks/service-areas.twig', array_merge($context, ServiceAreaContext::section($section, $layout)));
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', ['label' => 'Title', 'default_value' => __('Afhalen in jouw buurt', 'minomarkt')])
            ->addTextarea('description', ['label' => 'Description', 'rows' => 3])
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addSelect(self::FIELD_FILTER, [
                'label' => 'Gebieden',
                'choices' => [self::ALL_KINDS => 'Alle gebieden', ...AreaKind::choices()],
                'default_value' => self::ALL_KINDS,
                'return_format' => 'value',
            ])
            ->addNumber(self::FIELD_LIMIT, [
                'label' => 'Maximum aantal',
                'instructions' => 'Dichtstbijzijnde eerst. Laat leeg voor alle gebieden.',
                'min' => 0,
            ])
            ->addTrueFalse(self::FIELD_HUB_BUTTON, [
                'label' => 'Toon link naar het overzicht',
                'ui' => true,
                'default_value' => true,
            ])
        ;
    }
}
