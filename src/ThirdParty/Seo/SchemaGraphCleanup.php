<?php

declare(strict_types=1);

namespace App\ThirdParty\Seo;

use App\Core\Bootable;

final readonly class SchemaGraphCleanup implements Bootable
{
    private const string OPTIONS = 'wds_schema_options';

    private const string GRAPH_FILTER = 'wds_schema_printer_schema_data';

    private const string PERSON = 'Person';

    private const string LIST_ITEM = 'ListItem';

    /** @var array<string, bool|string> */
    private const array DISABLED_OPTIONS = [
        'sitelinks_search_box' => false,
        'schema_wp_header_footer' => false,
        'schema_main_navigation_menu' => '',
    ];

    public function boot(): void
    {
        add_filter('option_' . self::OPTIONS, [$this, 'options']);
        add_filter('default_option_' . self::OPTIONS, [$this, 'options']);
        add_filter(self::GRAPH_FILTER, [$this, 'graph']);
    }

    /**
     * @return array<array-key, mixed>
     */
    public function options(mixed $options): array
    {
        return [...(is_array($options) ? $options : []), ...self::DISABLED_OPTIONS];
    }

    /**
     * @param array<int, array<string, mixed>> $graph
     * @return array<int, array<string, mixed>>
     */
    public function graph(array $graph): array
    {
        $people = [];
        $kept = [];
        foreach ($graph as $node) {
            if (($node['@type'] ?? null) === self::PERSON) {
                $people[] = (string) ($node['@id'] ?? '');

                continue;
            }
            $kept[] = $node;
        }

        $titles = self::listedTitles();

        return array_map(fn (array $node): array => $this->clean($node, $people, $titles), $kept);
    }

    /**
     * @return array<string, string>
     */
    private static function listedTitles(): array
    {
        $posts = $GLOBALS['wp_query']->posts ?? [];
        $titles = [];
        foreach (is_array($posts) ? $posts : [] as $post) {
            if ($post instanceof \WP_Post) {
                $titles[(string) get_permalink($post)] = get_the_title($post);
            }
        }

        return $titles;
    }

    private static function titleBehind(string $url): string
    {
        $postId = url_to_postid($url);

        return $postId > 0 ? get_the_title($postId) : '';
    }

    /**
     * @param array<string, mixed> $node
     * @param array<string, string> $titles
     * @return array<string, mixed>
     */
    private function listItem(array $node, array $titles): array
    {
        if (isset($node['position']) && is_numeric($node['position'])) {
            $node['position'] = (int) $node['position'];
        }

        $url = $node['url'] ?? null;
        if (!isset($node['name']) && !isset($node['item']) && is_string($url)) {
            $title = $titles[$url] ?? self::titleBehind($url);
            if ($title !== '') {
                $node['name'] = html_entity_decode($title, ENT_QUOTES | ENT_HTML5);
            }
        }

        return $node;
    }

    /**
     * @param array<string, mixed> $node
     * @param list<string> $people
     * @param array<string, string> $titles
     * @return array<string, mixed>
     */
    private function clean(array $node, array $people, array $titles): array
    {
        $author = $node['author'] ?? null;
        if (is_array($author) && in_array($author['@id'] ?? null, $people, true)) {
            unset($node['author']);
        }

        if (($node['@type'] ?? null) === self::LIST_ITEM) {
            $node = $this->listItem($node, $titles);
        }

        foreach ($node as $key => $value) {
            if (is_array($value)) {
                $node[$key] = array_is_list($value)
                    ? array_map(fn (mixed $item): mixed => is_array($item) ? $this->clean($item, $people, $titles) : $item, $value)
                    : $this->clean($value, $people, $titles);
            }
        }

        return $node;
    }
}
