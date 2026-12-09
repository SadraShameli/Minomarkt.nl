<?php

declare(strict_types=1);

namespace App\ThirdParty\Seo;

use App\Core\Bootable;
use App\Helpers\ArticleContext;
use App\Product\ProductTaxonomy;
use App\ServiceArea\AreaHub;
use App\ServiceArea\AreaNarrative;
use App\ServiceArea\ServiceAreaDirectory;
use App\ServiceArea\ShopFact;
use App\ServiceArea\ShopFacts;
use App\Schema\ArchiveCrumb;

final class LlmsText implements Bootable
{
    private const string QUERY_VAR = 'mino_llms';

    private const string ROUTE = '^llms\.txt$';

    private const int ARTICLE_LIMIT = 50;

    public function boot(): void
    {
        add_action('init', [$this, 'rewrite']);
        add_filter('query_vars', [$this, 'queryVars']);
        add_action('template_redirect', [$this, 'render'], 0);
    }

    public function rewrite(): void
    {
        add_rewrite_rule(self::ROUTE, 'index.php?' . self::QUERY_VAR . '=1', 'top');
    }

    /**
     * @param list<string> $queryVars
     * @return list<string>
     */
    public function queryVars(array $queryVars): array
    {
        $queryVars[] = self::QUERY_VAR;

        return $queryVars;
    }

    public function render(): void
    {
        if (!self::requested()) {
            return;
        }

        status_header(200);
        header('Content-Type: text/plain; charset=utf-8');
        header('X-Robots-Tag: noindex');
        echo self::document();
        exit;
    }

    public static function document(): string
    {
        $lines = [
            '# ' . ShopFacts::name(),
            '',
            '> ' . sprintf(
                __('Halal grill en winkel voor Perzische en Midden-Oosterse boodschappen in %1$s, %2$s. Pizza\'s, döner, kapsalons, schotels en salades om online te bestellen en af te halen.', 'minomarkt'),
                ShopFacts::locality(),
                ShopFacts::city(),
            ),
            '',
            '## ' . __('Praktisch', 'minomarkt'),
            '',
        ];

        foreach (ShopFact::practical() as $fact) {
            $lines[] = '- ' . $fact->label . ': ' . $fact->value;
        }

        $lines = [...$lines, '', '## ' . __('Menu', 'minomarkt'), '', self::link(__('Volledig menu met prijzen', 'minomarkt'), ShopFacts::menuUrl())];
        foreach (self::categories() as $category) {
            $lines[] = $category;
        }

        $areas = ServiceAreaDirectory::all();
        if ($areas !== []) {
            $lines = [...$lines, '', '## ' . AreaHub::documentTitle(), '', self::link(__('Overzicht van alle wijken en plaatsen', 'minomarkt'), AreaHub::url())];
            foreach ($areas as $area) {
                $lines[] = self::link($area->name, $area->url, $area->distanceKm === null ? '' : AreaNarrative::distanceLabel($area->distanceKm));
            }
        }

        $articles = ArticleContext::latest(self::ARTICLE_LIMIT);
        $knowledgeBase = ArchiveCrumb::knowledgeBase();
        if ($articles !== [] && $knowledgeBase !== null) {
            $lines = [...$lines, '', '## ' . $knowledgeBase->name, ''];
            foreach ($articles as $article) {
                $lines[] = self::link($article['title'], $article['url'], $article['excerpt']);
            }
        }

        return implode("\n", $lines) . "\n";
    }

    private static function requested(): bool
    {
        return (string) get_query_var(self::QUERY_VAR) === '1';
    }

    /**
     * @return list<string>
     */
    private static function categories(): array
    {
        $terms = get_terms(['taxonomy' => ProductTaxonomy::Category->value, 'hide_empty' => true]);
        if (!is_array($terms)) {
            return [];
        }

        $lines = [];
        foreach ($terms as $term) {
            if (!$term instanceof \WP_Term) {
                continue;
            }

            $url = get_term_link($term);
            if (is_string($url)) {
                $lines[] = self::link($term->name, $url, $term->description);
            }
        }

        return $lines;
    }

    private static function link(string $title, string $url, string $note = ''): string
    {
        $line = sprintf('- [%s](%s)', self::plain($title), $url);
        $note = self::plain($note);

        return $note !== '' ? $line . ': ' . $note : $line;
    }

    private static function plain(string $text): string
    {
        $decoded = html_entity_decode(wp_strip_all_tags($text), ENT_QUOTES | ENT_HTML5);

        return trim((string) preg_replace('/\s+/u', ' ', $decoded));
    }
}
