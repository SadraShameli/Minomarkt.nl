<?php
/**
 * Handles to analyze post content.
 *
 * @package SmartCrawl
 */

namespace SmartCrawl\Controllers;

use SmartCrawl\Html;
use SmartCrawl\Singleton;
use SmartCrawl\Settings;

/**
 * Content Analysis controller.
 */
class Analysis_Content extends Controller {

	use Singleton;

	const STRATEGY_STRICT = 'strict';

	const STRATEGY_MODERATE = 'moderate';

	const STRATEGY_LOOSE = 'loose';

	const STRATEGY_MANUAL = 'manual';

	/**
	 * Analysis strategy.
	 *
	 * @var string
	 */
	private $strategy;

	/**
	 * Constructor.
	 */
	protected function __construct() {
		parent::__construct();

		$this->set_analysis_strategy( $this->get_analysis_strategy_option() );
	}

	/**
	 * Checks if analysis is running.
	 *
	 * @return bool
	 */
	private function is_analysis_running() {
		return ! empty( $_GET['wds-frontend-check'] ) && ! is_admin() && is_user_logged_in(); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	}

	/**
	 * Initializes methods for controller.
	 *
	 * @return void
	 */
	protected function init() {
		$priority = $this->priority();

		// In strict mode, wrap the post content in a div.
		add_filter( 'the_content', array( $this, 'wrap_post_content' ), $priority );

		// Try to remove as much stuff from the page as possible by intercepting common template tags.
		add_action( 'init', array( $this, 'hook_template_tag_interceptors' ), - $priority );

		// Based on the current analysis strategy, return a content value.
		add_filter( 'wds-analysis-content', array( $this, 'filter_analysis_content' ), - $priority );
	}

	/**
	 * Retrieves analysis strategy.
	 *
	 * @return string
	 */
	public function get_analysis_strategy() {
		return $this->strategy;
	}

	/**
	 * Sets analysis strategy.
	 *
	 * @param string $strategy Strategy.
	 *
	 * @return void
	 */
	public function set_analysis_strategy( $strategy ) {
		$this->strategy = $strategy;
	}

	/**
	 * Filters content for analysis.
	 *
	 * @param string $content Content to be analyzed.
	 *
	 * @return string
	 */
	public function filter_analysis_content( $content ) {
		$strategy = $this->get_analysis_strategy();
		switch ( $strategy ) {
			// When strategy is moderate, return the page minus header, footer, sidebar etc.
			case self::STRATEGY_MODERATE:
				return $this->remove_redundant_tags( $content );

			// When strategy is manual, return the explicitly marked content.
			case self::STRATEGY_MANUAL:
				return $this->get_fragments_by_class(
					$content,
					'.smartcrawl-checkup-included'
				);

			// When strategy is strict, only return whatever is within the_content().
			case self::STRATEGY_STRICT:
				return $this->get_fragments_by_class(
					$content,
					'.wds-frontend-content-check'
				);

			// When strategy is loose, return the whole page content.
			case self::STRATEGY_LOOSE:
			default:
				return $content;
		}
	}

	/**
	 * Removes unnecessary sections from content.
	 *
	 * @return void
	 */
	public function hook_template_tag_interceptors() {
		if ( ! $this->is_analysis_running() ) {
			return;
		}

		// Increase memory limit and execution time for large content pages.
		$this->increase_resource_limits();

		// We never want to see the admin bar in analysis.
		add_filter( 'show_admin_bar', '__return_false' );

		if ( $this->get_analysis_strategy() === self::STRATEGY_MODERATE ) {

			$priority = $this->priority();
			add_action( 'register_sidebar', array( $this, 'remove_sidebar' ), $priority );
			add_filter( 'comments_template', array( $this, 'remove_comments_area' ), $priority );
			add_filter( 'previous_post_link', '__return_empty_string', $priority );
			add_filter( 'next_post_link', '__return_empty_string', $priority );
			add_filter( 'get_avatar', '__return_empty_string', $priority );
			add_filter( 'get_search_form', '__return_empty_string', $priority );
		}
	}

	/**
	 * Removes each sidebar from the page.
	 *
	 * @param array $sidebar Sidebar.
	 */
	public function remove_sidebar( $sidebar ) {
		unregister_sidebar( $sidebar['id'] );
	}

	/**
	 * Removes the comment area by returning an empty file as the new comments template.
	 *
	 * @return string An empty string to be used as the comment template.
	 */
	public function remove_comments_area() {
		return SMARTCRAWL_PLUGIN_DIR . 'core/resources/empty-comments-template.php';
	}

	/**
	 * Wraps post content in a container so we can identify it later
	 *
	 * @param string $content The original post content.
	 *
	 * @return string Content wrapped in a container
	 */
	public function wrap_post_content( $content ) {
		if ( $this->is_analysis_running() && $this->get_analysis_strategy() === self::STRATEGY_STRICT ) {
			return '<div class="wds-frontend-content-check">' . trim( $content ) . '</div>';
		}

		return $content;
	}

	/**
	 * Returns hook priority to be used in this controller.
	 *
	 * @return int
	 */
	private function priority() {
		return 99999;
	}

	/**
	 * Retrieves analysis strategy from db option.
	 *
	 * @return string
	 */
	private function get_analysis_strategy_option() {
		$options = Settings::get_options();

		return empty( $options['analysis_strategy'] )
			? self::STRATEGY_STRICT
			: $options['analysis_strategy'];
	}

	/**
	 * Removes redundant tags.
	 *
	 * @param string $content Content to be analyzed.
	 *
	 * @return string
	 */
	private function remove_redundant_tags( $content ) {
		$redundant_tags = array( 'header', 'nav', 'footer', 'aside', 'script', 'style' );
		$content        = Html::remove_tags( $content, $redundant_tags );

		return $this->remove_utility_links( $content );
	}

	/**
	 * Removes theme utility chrome that is not editorial content.
	 *
	 * @param string $content Content to be analyzed.
	 *
	 * @return string
	 */
	private function remove_utility_links( $content ) {
		if ( empty( $content ) ) {
			return $content;
		}

		if ( ! class_exists( '\simple_html_dom' ) ) {
			require_once SMARTCRAWL_PLUGIN_DIR . 'external/simple_html_dom.php';
		}

		$dom = new \simple_html_dom();
		$dom->load( $content );

		$always_remove = array(
			'a.skip-link',
			'a.post-edit-link',
			'a#cancel-comment-reply-link',
			'#wpadminbar',
		);

		foreach ( $always_remove as $selector ) {
			$nodes = $dom->find( $selector );
			if ( empty( $nodes ) ) {
				continue;
			}
			foreach ( $nodes as $node ) {
				$node->outertext = '';
			}
		}

		$chrome_outside_content = array(
			'.wp-block-comments',
			'.comments-area',
			'#comments',
			'.comment-respond',
			'#respond',
			'.wp-block-query',
			'.wp-block-post-author-name',
			'.wp-block-post-author',
			'.wp-block-post-terms',
			'.wp-block-post-date',
			'.wp-block-post-navigation',
			'.post-navigation',
		);

		foreach ( $chrome_outside_content as $selector ) {
			$nodes = $dom->find( $selector );
			if ( empty( $nodes ) ) {
				continue;
			}
			foreach ( $nodes as $node ) {
				if ( $this->is_inside_post_content( $node ) ) {
					continue;
				}
				$node->outertext = '';
			}
		}

		return $dom->save();
	}

	/**
	 * Whether a DOM node sits inside the post body container.
	 *
	 * @param object $node simple_html_dom_node.
	 *
	 * @return bool
	 */
	private function is_inside_post_content( $node ) {
		$parent = isset( $node->parent ) ? $node->parent : null;
		while ( $parent ) {
			$class = isset( $parent->class ) ? (string) $parent->class : '';
			if (
				false !== strpos( $class, 'entry-content' )
				|| false !== strpos( $class, 'wp-block-post-content' )
				|| false !== strpos( $class, 'wds-frontend-content-check' )
			) {
				return true;
			}
			$parent = isset( $parent->parent ) ? $parent->parent : null;
		}

		return false;
	}

	/**
	 * Retrieves HTML tags by class.
	 *
	 * @param string $content Content to find tags from.
	 * @param string $css_selector CSS selector.
	 *
	 * @return string
	 */
	private function get_fragments_by_class( $content, $css_selector ) {
		$bits = Html::find( $css_selector, $content );

		return (string) trim( join( "\n", $bits ) );
	}

	/**
	 * Increases PHP memory limit and execution time for large content pages.
	 *
	 * @return void
	 */
	private function increase_resource_limits() {
		// Increase memory limit to 256M if not already higher.
		$current_memory_limit = ini_get( 'memory_limit' );
		if ( $current_memory_limit ) {
			$current_memory_bytes = $this->convert_to_bytes( $current_memory_limit );
			$target_memory_bytes = 256 * 1024 * 1024; // 256M.
			if ( $current_memory_bytes < $target_memory_bytes ) {
				@ini_set( 'memory_limit', '256M' ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
			}
		}

		// Increase max execution time to 60 seconds if not already higher.
		$current_max_execution_time = ini_get( 'max_execution_time' );
		if ( $current_max_execution_time && $current_max_execution_time > 0 && $current_max_execution_time < 60 ) {
			@set_time_limit( 60 ); // phpcs:ignore WordPress.PHP.NoSilencedErrors.Discouraged
		}
	}

	/**
	 * Converts memory limit string to bytes.
	 *
	 * @param string $value Memory limit string (e.g., '128M', '256M').
	 *
	 * @return int Memory limit in bytes.
	 */
	private function convert_to_bytes( $value ) {
		$value = trim( $value );
		$last = strtolower( $value[ strlen( $value ) - 1 ] );
		$value = (int) $value;

		switch ( $last ) {
			case 'g':
				$value *= 1024;
				// No break - fall through.
			case 'm':
				$value *= 1024;
				// No break - fall through.
			case 'k':
				$value *= 1024;
		}

		return $value;
	}
}
