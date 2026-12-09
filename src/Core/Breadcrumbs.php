<?php

declare(strict_types=1);

namespace App\Core;

use App\Schema\ArchiveCrumb;
use Twig\Environment;
use Twig\TwigFunction;
use WP_Term;

final class Breadcrumbs implements Bootable
{
    public function boot(): void
    {
        add_filter('timber/twig', [$this, 'add_to_twig']);
    }

    public function add_to_twig(Environment $twig): Environment
    {
        $twig->addFunction(new TwigFunction('custom_breadcrumbs', [$this, 'custom_breadcrumbs']));

        return $twig;
    }

    /**
     * @param array<string, mixed> $args
     */
    public function custom_breadcrumbs(array $args = []): string
    {
        if (is_front_page()) {
            return '';
        }

        if (is_404()) {
            $defaults = [
                'breadcrumbs_id' => 'breadcrumbs',
                'breadcrumbs_classes' => 'breadcrumb-trail breadcrumbs',
                'home_title' => esc_html__('Home', 'minomarkt'),
            ];
            $args = wp_parse_args($args, $defaults);

            $html = '<ul id="' . esc_attr($args['breadcrumbs_id']) . '" class="' . esc_attr($args['breadcrumbs_classes']) . '">';
            $html .= '<li class="item-home">
                <a class="bread-link bread-home"
                    href="' . get_home_url() . '"
                    title="' . esc_attr($args['home_title']) . '">' . esc_html($args['home_title']) . '</a></li>';
            $html .= '<li class="item-parent-dots"><span tabindex="0">...</span></li>';
            $html .= '<li class="item-current">
                    <span class="bread-current"
                        title="' . esc_attr__('404', 'minomarkt') . '">' . esc_html__('404', 'minomarkt') . '</span></li>';
            $html .= '</ul>';

            global $allowedposttags;
            $allowed_atts = [
                'tabindex' => [],
            ];
            $allowedposttags['span'] = $allowed_atts;

            return wp_kses(stripslashes_deep($html), $allowedposttags);
        }

        global $post;

        $defaults = [
            'breadcrumbs_id' => 'breadcrumbs',
            'breadcrumbs_classes' => 'breadcrumb-trail breadcrumbs',
            'home_title' => esc_html__('Home', 'minomarkt'),
        ];
        $args = wp_parse_args($args, $defaults);

        $html = '<ul id="' . esc_attr($args['breadcrumbs_id']) . '" class="' . esc_attr($args['breadcrumbs_classes']) . '">';
        $html .= '<li class="item-home">
            <a class="bread-link bread-home"
                href="' . get_home_url() . '"
                title="' . esc_attr($args['home_title']) . '">' . esc_html($args['home_title']) . '</a></li>';

        $html .= '<li class="item-parent-dots"><span tabindex="0">...</span></li>';

        if (function_exists('is_woocommerce') && is_product() && isset($post) && $post) {
            $shop_page_id = wc_get_page_id('shop');
            if ($shop_page_id) {
                $shop_url = get_permalink($shop_page_id);
                if (is_string($shop_url)) {
                    $shop_title = get_the_title($shop_page_id);
                    $html .= '<li class="item-parent item-parent-shop">
                        <a class="bread-parent bread-parent-shop"
                            href="' . esc_url($shop_url) . '"
                            title="' . esc_attr($shop_title) . '">' . esc_html($shop_title) . '</a></li>';
                }
            }

            $terms = wp_get_post_terms($post->ID, 'product_cat');
            if (!empty($terms) && !is_wp_error($terms)) {
                $main_term = $terms[0];
                $term_link = get_term_link($main_term);
                if (is_string($term_link)) {
                    $html .= '<li class="item-parent item-parent-' . esc_attr($main_term->slug) . '">
                        <a class="bread-parent bread-parent-' . esc_attr($main_term->slug) . '"
                            href="' . esc_url($term_link) . '"
                            title="' . esc_attr($main_term->name) . '">' . esc_html($main_term->name) . '</a></li>';
                }
            }
        } elseif (function_exists('is_woocommerce') && (is_product_category() || is_product_tag() || is_post_type_archive('product'))) {
            $shop_page_id = wc_get_page_id('shop');
            if ($shop_page_id) {
                $shop_url = get_permalink($shop_page_id);
                $shop_title = get_the_title($shop_page_id);
                $isShopRoot = is_post_type_archive('product');
                if (is_string($shop_url)) {
                    if ($isShopRoot) {
                        $html .= '<li class="item-current item-shop"><span class="bread-current bread-shop">' . esc_html($shop_title) . '</span></li>';
                    } else {
                        $html .= '<li class="item-parent item-parent-shop">
                            <a class="bread-parent bread-parent-shop"
                                href="' . esc_url($shop_url) . '"
                                title="' . esc_attr($shop_title) . '">' . esc_html($shop_title) . '</a></li>';
                    }
                }
            }

            $archive = get_queried_object();
            if (!is_post_type_archive('product') && $archive instanceof WP_Term) {
                $html .= '<li class="item-current item-archive"><span class="bread-current bread-archive">' . esc_html($archive->name) . '</span></li>';
            }
        } elseif (is_singular() && !is_product()) {
            $current_post_id = get_the_ID();

            if (!$current_post_id && isset($post) && isset($post->ID)) {
                $current_post_id = $post->ID;
            }

            if ($current_post_id) {
                $archive = ArchiveCrumb::forPostType((string) get_post_type($current_post_id));
                if ($archive !== null) {
                    $html .= self::archiveParentItem($archive);
                }

                if (!is_attachment() && isset($post) && isset($post->post_parent) && $post->post_parent) {
                    $parents = get_post_ancestors($current_post_id);
                    $parents = array_reverse($parents);

                    if (count($parents) > 2) {
                        $html .= '<li class="item-parent"><span class="bread-separator">&hellip;</span></li>';
                        $parents = array_slice($parents, -2);
                    }

                    foreach ($parents as $parent) {
                        $title = wp_strip_all_tags(get_the_title($parent));
                        $html .= '<li class="item-parent item-parent-' . $parent . '">
                            <a class="bread-parent bread-parent-' . $parent . '"
                                href="' . esc_url(get_permalink($parent) ?: '') . '"
                                title="' . esc_attr(get_the_title($parent)) . '">' . esc_html($title) . '</a></li>';
                    }
                }

                $current_title = get_the_title($current_post_id);
                if ($current_title) {
                    $title = wp_strip_all_tags($current_title);
                    $html .= '<li class="item-current item-' . $current_post_id . '">
                        <span class="bread-current bread-' . $current_post_id . '"
                            title="' . esc_attr($current_title) . '">' . esc_html($title) . '</span></li>';
                }
            }
        } elseif (is_category()) {
            $category = get_queried_object();
            if ($category instanceof WP_Term) {
                $parent = $category->parent;

                if ($parent !== 0) {
                    $parent_category = get_category($parent);

                    if ($parent_category instanceof WP_Term) {
                        $category_link = get_category_link($parent);
                        $title = esc_html($parent_category->name);

                        $html .= '<li class="item-parent item-parent-' . esc_attr($parent_category->slug) . '">
                        <a class="bread-parent bread-parent-' . esc_attr($parent_category->slug) . '"
                            href="' . esc_url($category_link) . '"
                            title="' . esc_attr($parent_category->name) . '">' . $title . '</a></li>';
                    }
                }

                $cat = single_cat_title('', false);
                if (is_string($cat) && $cat !== '') {
                    $html .= '<li class="item-current item-cat">
                            <span class="bread-current bread-cat"
                                title="' . esc_attr($cat) . '">' . esc_html($cat) . '</span></li>';
                }
            }
        } elseif (is_post_type_archive()) {
            $archive = ArchiveCrumb::forPostType((string) get_query_var('post_type'));
            if ($archive !== null) {
                $html .= '<li class="item-current item-archive"><span class="bread-current bread-archive">' . esc_html($archive->name) . '</span></li>';
            }
        } elseif (is_archive()) {
            $archive = get_queried_object();
            if ($archive instanceof WP_Term) {
                $custom_tax_name = $archive->name;
                $html .= '<li class="item-current item-archive"><span class="bread-current bread-archive">' . esc_html(ucfirst($custom_tax_name)) . '</span></li>';
            }
        } elseif (is_search()) {
            $title = wp_strip_all_tags(get_search_query());
            $html .= '<li class="item-current">
                    <span class="bread-current"
                        title="' . esc_attr(get_search_query()) . '">' . __('Zoekresultaten voor', 'minomarkt') . ' ' . esc_html($title) . '</span></li>';
        } else {
            $current_post_id = get_the_ID();
            if ($current_post_id) {
                $current_title = get_the_title($current_post_id);
                if ($current_title) {
                    $title = wp_strip_all_tags($current_title);
                    $html .= '<li class="item-current item-' . $current_post_id . '">
                        <span class="bread-current bread-' . $current_post_id . '"
                            title="' . esc_attr($current_title) . '">' . esc_html($title) . '</span></li>';
                }
            }
        }

        $html .= '</ul>';

        global $allowedposttags;
        $allowed_atts = [
            'tabindex' => [],
        ];
        $allowedposttags['span'] = $allowed_atts;

        return wp_kses(stripslashes_deep($html), $allowedposttags);
    }

    private static function archiveParentItem(ArchiveCrumb $archive): string
    {
        return '<li class="item-parent item-parent-archive">
            <a class="bread-parent bread-parent-archive"
                href="' . esc_url($archive->url) . '"
                title="' . esc_attr($archive->name) . '">' . esc_html($archive->name) . '</a></li>';
    }
}
