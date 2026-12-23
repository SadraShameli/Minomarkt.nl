<?php
/**
 * Rewrites WordPress oEmbed responses to match SmartCrawl Open Graph metadata.
 *
 * @package SmartCrawl
 */

namespace SmartCrawl\Social;

use SmartCrawl\Admin\Settings\Admin_Settings;
use SmartCrawl\Cache\Post_Cache;
use SmartCrawl\Entities\Entity;
use SmartCrawl\Settings;
use SmartCrawl\Singleton;

/**
 * Class Oembed_Response
 */
class Oembed_Response {

	use Singleton;

	/**
	 * Is running flag.
	 *
	 * @var bool
	 */
	private $is_running = false;

	/**
	 * Runs after WordPress' get_oembed_response_data_rich() filter (priority 10).
	 */
	const FILTER_PRIORITY = 11;

	/**
	 * Boot the hooking part.
	 *
	 * @return void
	 */
	public static function run() {
		self::get()->add_hooks();
	}

	/**
	 * Register hooks.
	 *
	 * @return void
	 */
	private function add_hooks() {
		if ( $this->is_running ) {
			return;
		}

		add_filter( 'oembed_response_data', array( $this, 'filter_oembed_response_data' ), self::FILTER_PRIORITY, 4 );

		$this->is_running = true;
	}

	/**
	 * Aligns oEmbed response data with SmartCrawl Open Graph values.
	 *
	 * @param array    $data   The oEmbed response data.
	 * @param \WP_Post $post   The post object.
	 * @param int      $width  The requested width.
	 * @param int      $height The calculated height.
	 *
	 * @return array
	 */
	public function filter_oembed_response_data( $data, $post, $width, $height ) {
		if ( empty( $post->ID ) || ! $this->should_apply_opengraph_data() ) {
			return $data;
		}

		$entity = Post_Cache::get()->get_post( $post->ID );
		if ( ! $entity || ! $entity->is_opengraph_enabled() ) {
			return $data;
		}

		$title = $entity->get_opengraph_title();
		if ( $title ) {
			$data['title'] = wp_strip_all_tags( stripslashes( $title ) );
		}

		$description = $entity->get_opengraph_description();
		if ( $description ) {
			$data['description'] = wp_strip_all_tags( stripslashes( $description ) );
		}

		$image = $this->get_opengraph_image_details( $entity, $width );
		if ( ! empty( $image['url'] ) ) {
			$data['thumbnail_url']    = $image['url'];
			$data['thumbnail_width']  = ! empty( $image['width'] ) ? (int) $image['width'] : (int) $width;
			$data['thumbnail_height'] = ! empty( $image['height'] ) ? (int) $image['height'] : (int) $height;
		}

		/**
		 * Filters the oEmbed response data after SmartCrawl applies Open Graph values.
		 *
		 * @param array    $data   The oEmbed response data.
		 * @param \WP_Post $post   The post object.
		 * @param Entity   $entity The SmartCrawl entity.
		 * @param int      $width  The requested width.
		 * @param int      $height The calculated height.
		 */
		return apply_filters( 'smartcrawl_oembed_response_data', $data, $post, $entity, $width, $height );
	}

	/**
	 * Resolves the first Open Graph image for oEmbed output.
	 *
	 * @param Entity $entity The SmartCrawl entity.
	 * @param int    $width  The requested oEmbed width.
	 *
	 * @return array {
	 *     @type string $url    Image URL.
	 *     @type int    $width  Image width.
	 *     @type int    $height Image height.
	 * }
	 */
	private function get_opengraph_image_details( Entity $entity, $width ) {
		$from_tags = $this->get_image_from_opengraph_tags( $entity->get_opengraph_tags() );
		if ( ! empty( $from_tags['url'] ) ) {
			return $from_tags;
		}

		$images = $entity->get_opengraph_images();
		if ( empty( $images ) || ! is_array( $images ) ) {
			return array();
		}

		foreach ( $images as $image ) {
			$details = $this->parse_image_details( $image, $width );
			if ( ! empty( $details['url'] ) ) {
				return $details;
			}
		}

		return array();
	}

	/**
	 * Finds the first og:image entry from rendered Open Graph tags.
	 *
	 * @param array $tags Open Graph tags.
	 *
	 * @return array
	 */
	private function get_image_from_opengraph_tags( $tags ) {
		if ( ! is_array( $tags ) ) {
			return array();
		}

		foreach ( $tags as $tag_value ) {
			if ( ! is_array( $tag_value ) ) {
				continue;
			}

			if ( ! empty( $tag_value['og:image'] ) ) {
				return array(
					'url'    => $this->normalize_image_url( $tag_value['og:image'] ),
					'width'  => (int) \smartcrawl_get_array_value( $tag_value, 'og:image:width' ),
					'height' => (int) \smartcrawl_get_array_value( $tag_value, 'og:image:height' ),
				);
			}

			$nested = $this->get_image_from_opengraph_tags( $tag_value );
			if ( ! empty( $nested['url'] ) ) {
				return $nested;
			}
		}

		return array();
	}

	/**
	 * Normalizes an image array into oEmbed thumbnail details.
	 *
	 * @param mixed $image Image attachment ID, URL, or wp_get_attachment_image_src array.
	 * @param int   $width Requested oEmbed width.
	 *
	 * @return array
	 */
	private function parse_image_details( $image, $width ) {
		$url   = '';
		$img_w = 0;
		$img_h = 0;

		if ( is_numeric( $image ) ) {
			$attachment = wp_get_attachment_image_src( (int) $image, array( (int) $width, 0 ) );
			if ( ! $attachment ) {
				$attachment = wp_get_attachment_image_src( (int) $image, 'large' );
			}
			if ( ! $attachment ) {
				$attachment = wp_get_attachment_image_src( (int) $image, 'full' );
			}

			if ( $attachment ) {
				$url   = $attachment[0];
				$img_w = $attachment[1];
				$img_h = $attachment[2];
			}
		} elseif ( is_array( $image ) ) {
			$url   = (string) \smartcrawl_get_array_value( $image, 0 );
			$img_w = (int) \smartcrawl_get_array_value( $image, 1 );
			$img_h = (int) \smartcrawl_get_array_value( $image, 2 );
		} elseif ( is_string( $image ) ) {
			$url = $image;
		}

		$url = $this->normalize_image_url( $url );
		if ( ! $url ) {
			return array();
		}

		if ( ! $img_w || ! $img_h ) {
			$attachment = \smartcrawl_get_attachment_by_url( $url );
			if ( $attachment ) {
				$img_w = (int) $attachment['width'];
				$img_h = (int) $attachment['height'];
			}
		}

		return array(
			'url'    => $url,
			'width'  => $img_w,
			'height' => $img_h,
		);
	}

	/**
	 * Ensures the image URL is absolute.
	 *
	 * @param string $url Image URL.
	 *
	 * @return string
	 */
	private function normalize_image_url( $url ) {
		$url = esc_url_raw( trim( (string) $url ) );
		if ( ! $url ) {
			return '';
		}

		if ( 0 === strpos( $url, '//' ) ) {
			return ( is_ssl() ? 'https:' : 'http:' ) . $url;
		}

		if ( ! wp_parse_url( $url, PHP_URL_SCHEME ) ) {
			return home_url( $url );
		}

		return $url;
	}

	/**
	 * Checks whether Open Graph oEmbed overrides should run.
	 *
	 * @return bool
	 */
	private function should_apply_opengraph_data() {
		if ( ! Settings::get_setting( 'social' ) ) {
			return false;
		}

		if ( ! Admin_Settings::is_tab_allowed( Settings::TAB_SOCIAL ) ) {
			return false;
		}

		$settings = Settings::get_component_options( Settings::COMP_SOCIAL );

		return ! empty( $settings['og-enable'] );
	}
}
