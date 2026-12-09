<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

use App\Core\ExtendTwig;
use App\ThirdParty\Seo\CataloguePagination;

final class FacetHtmlRenderer
{
    private const string COUNT_PAGER_MODE = 'counts';

    private const string CHOICE_COUNTER_PATTERN = '#\s?<span class="facetwp-counter">\([^)]*\)</span>#';

    /**
     * @param array<string, bool|string> $attributes
     */
    public function renderInitialFacet(string $html, array $attributes): string
    {
        $name = $attributes['facet'] ?? null;
        if (!is_string($name) || !function_exists('FWP')) {
            return $html;
        }

        $facet = FWP()->helper->get_facet_by_name($name);
        $end = strrpos($html, '</div>');
        if (!is_array($facet) || $end === false) {
            return $html;
        }

        $type = $facet['ui_type'] ?? $facet['type'] ?? null;
        $renderer = is_string($type) ? (FWP()->helper->facet_types[$type] ?? null) : null;
        $urlVars = FWP()->request->url_vars;
        $values = $urlVars[$name] ?? [];
        $params = ['facet' => $facet, 'selected_values' => []];

        if ($renderer instanceof \FacetWP_Facet_Search) {
            $terms = is_array($values) ? array_filter($values, 'is_string') : [];
            $params['selected_values'] = FWP()->helper->sanitize(implode(',', $terms));
        } elseif ($renderer instanceof \FacetWP_Facet_Pager) {
            if (($facet['pager_type'] ?? null) !== self::COUNT_PAGER_MODE || !FWP()->facet->query instanceof \WP_Query) {
                return $html;
            }
        } elseif (!$renderer instanceof \FacetWP_Facet_Reset) {
            return $html;
        }

        $rendered = $renderer->render($params);
        if (!is_string($rendered)) {
            return $html;
        }

        $rendered = apply_filters('facetwp_facet_html', $rendered, $params);
        $html = substr_replace($html, $rendered, $end, 0);
        $selectedFacets = array_intersect_key($urlVars, array_column(FWP()->helper->get_facets(), 'name', 'name'));
        if ($renderer instanceof \FacetWP_Facet_Reset && ($facet['auto_hide'] ?? null) === 'yes' && !array_filter($selectedFacets, 'is_array')) {
            $processor = new \WP_HTML_Tag_Processor($html);
            if ($processor->next_tag()) {
                $processor->add_class('facetwp-hidden');
            }

            return $processor->get_updated_html();
        }

        return $html;
    }

    /**
     * @param array<string, mixed> $params
     */
    public function decorateFacetHtml(string $html, array $params): string
    {
        if ($html === '') {
            return __('Geen resultaten gevonden', 'minomarkt');
        }

        $facetName = $params['facet']['name'] ?? '';
        if ($facetName === 'reset') {
            $icon = '<span class="facetwp-reset-icon">' . ExtendTwig::fetchSvg('cross') . '</span>';
            $html = str_replace('</a>', $icon . '</a>', $html);
        }

        $html = (string) preg_replace(self::CHOICE_COUNTER_PATTERN, '', $html);

        $processor = new \WP_HTML_Tag_Processor($html);
        if (($params['facet']['type'] ?? null) === 'search' && $processor->next_tag(['class_name' => 'facetwp-search'])) {
            $label = $processor->get_attribute('placeholder');
            if (is_string($label)) {
                $processor->set_attribute('aria-label', $label);
            }
        }

        while ($processor->next_tag(['class_name' => 'facetwp-toggle'])) {
            $processor->set_attribute('data-mino-facet-toggle', '');
        }

        return $processor->get_updated_html();
    }

    /**
     * @param array{page: int|string, label: int|string, extra_class: false|string} $params
     */
    public function pagerLink(string $html, array $params): string
    {
        $direction = is_string($params['extra_class']) ? FacetPagerDirection::tryFrom($params['extra_class']) : null;

        $processor = new \WP_HTML_Tag_Processor($html);
        if (!$processor->next_tag(['tag_name' => 'A'])) {
            return $html;
        }

        $page = filter_var($params['page'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($page !== false) {
            $processor->set_attribute('href', CataloguePagination::url($page));
            $processor->set_attribute('data-mino-facet-page', '');
        }

        if ($direction === null) {
            return $processor->get_updated_html();
        }

        $processor->set_attribute('aria-label', $direction->label());

        return str_replace(
            '>' . $params['label'] . '</a>',
            '>' . ExtendTwig::fetchSvg($direction->icon()) . '</a>',
            $processor->get_updated_html(),
        );
    }

    /**
     * @param array<string, mixed> $params
     */
    public function resultCount(string $output, array $params): string
    {
        return (string) ($params['total'] ?? $output);
    }
}
