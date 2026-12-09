<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Core\Cache\EdgeCacheTag;
use App\Helpers\BundleContext;
use App\Helpers\ProductArchiveContext;
use App\Product\ProductTaxonomy;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\PostTypes\PostTypeBundle;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use Timber\Timber;

final class BlockBundle extends BaseBlock
{
    public static string $blockName = 'bundle';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Pakketten';

    public static string $blockIcon = 'archive';

    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        if (!$is_preview) {
            EdgeCacheTag::Bundles->tag();
        }

        $bundles = [];
        $archiveTerm = ProductArchiveContext::term();
        foreach ($this->resolveIds($fields) as $id) {
            $bundle = Bundle::find($id);
            if ($bundle === null || ($archiveTerm !== null && !$this->matchesCategory($bundle, $archiveTerm))) {
                continue;
            }
            $bundles[] = BundleContext::build($bundle);
        }

        if ($bundles === []) {
            return;
        }

        $context['bundles'] = $bundles;
        $context['display'] = is_string($fields['display'] ?? null) ? $fields['display'] : 'grid';
        $context['hubButton'] = BundleHub::button();

        Timber::render('blocks/bundle.twig', $context);
    }

    private function matchesCategory(Bundle $bundle, \WP_Term $archive): bool
    {
        if ($archive->taxonomy !== ProductTaxonomy::Category->value) {
            return false;
        }

        foreach ($bundle->items as $item) {
            $terms = get_the_terms($item->productId, $archive->taxonomy);
            if (!is_array($terms)) {
                continue;
            }

            foreach ($terms as $term) {
                if ($term->term_id === $archive->term_id || term_is_ancestor_of($archive, $term, $archive->taxonomy)) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * @param array<string, mixed> $fields
     * @return array<int, int>
     */
    private function resolveIds(array $fields): array
    {
        $selected = $fields['selected_bundles'] ?? null;
        if (is_array($selected) && $selected !== []) {
            return array_map('intval', $selected);
        }

        return array_map(static fn (Bundle $bundle): int => $bundle->id, Bundle::published());
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Titel',
            ])
            ->addRelationship('selected_bundles', [
                'label' => 'Selecteer pakketten',
                'instructions' => 'Laat leeg om alle gepubliceerde pakketten te tonen.',
                'post_type' => [PostTypeBundle::$postTypeName],
                'filters' => ['search'],
                'elements' => ['featured_image'],
                'return_format' => 'id',
            ])
            ->addSelect('display', [
                'label' => 'Weergave',
                'choices' => [
                    'grid' => 'Grid',
                    'single' => 'Enkel (uitgelicht)',
                    'slider' => 'Slider',
                ],
                'default_value' => 'grid',
                'allow_null' => 0,
                'return_format' => 'value',
            ])
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
