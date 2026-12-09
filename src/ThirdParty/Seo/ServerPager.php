<?php

declare(strict_types=1);

namespace App\ThirdParty\Seo;

use App\Core\Bootable;

final class ServerPager implements Bootable
{
    private const string FACET_TYPE = 'pager';
    private const string PAGER_TYPE = 'numbers';

    public function boot(): void
    {
        add_filter('facetwp_shortcode_html', [$this, 'render'], 20, 2);
    }

    /**
     * @param array<string, bool|string> $attributes
     */
    public function render(string $html, array $attributes): string
    {
        $name = $attributes['facet'] ?? null;
        if (!CataloguePagination::applies() || !is_string($name) || !function_exists('FWP')) {
            return $html;
        }

        $facet = FWP()->helper->get_facet_by_name($name);
        if (!is_array($facet) || ($facet['type'] ?? null) !== self::FACET_TYPE || ($facet['pager_type'] ?? null) !== self::PAGER_TYPE) {
            return $html;
        }

        $renderer = FWP()->facet;
        $pager = FWP()->helper->facet_types[self::FACET_TYPE] ?? null;
        if (!$renderer->query instanceof \WP_Query || !$pager instanceof \FacetWP_Facet_Pager) {
            return $html;
        }

        $position = strrpos($html, '</div>');
        if ($position === false) {
            return $html;
        }

        $markup = $pager->render(['facet' => $facet]);
        $processor = new \WP_HTML_Tag_Processor($html);
        if ($processor->next_tag(['tag_name' => 'DIV'])) {
            $processor->set_attribute('data-mino-catalogue-pager', '');
            $html = $processor->get_updated_html();
            $position = strrpos($html, '</div>');
        }

        return is_string($markup) && $position !== false ? substr_replace($html, $markup, $position, 0) : $html;
    }
}
