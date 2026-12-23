<?php

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( 'acffp_acf_field_focuspoint' ) ) :

	class acffp_acf_field_focuspoint extends acf_field {

		/** @var array<string, string> */
		public $settings;

		/**
		 * @param array<string, string> $settings
		 */
		public function __construct( $settings ) {

			$this->name     = 'focuspoint';
			$this->label    = __( 'FocusPoint', 'acf-focuspoint' );
			$this->category = 'content';
			$this->settings = $settings;

			$this->defaults = array(
				'preview_size' => 'large',
				'library'      => 'all',
				'mime_types'   => '',
				'min_width'    => '',
				'min_height'   => '',
				'min_size'     => '',
				'max_width'    => '',
				'max_height'   => '',
				'max_size'     => '',
			);

			parent::__construct();
		}

		/**
		 * @param array<string, mixed> $field
		 * @return void
		 */
		public function render_field_settings( $field ) {

			acf_render_field_setting(
				$field,
				array(
					'label'        => __( 'Preview Size', 'acf-focuspoint' ),
					'instructions' => __( 'Image used to create a FocusPoint. Should be around the same image ratio as Image Size', 'acf-focuspoint' ),
					'type'         => 'select',
					'name'         => 'preview_size',
					'choices'      => acf_get_image_sizes(),
				)
			);

			acf_render_field_setting(
				$field,
				array(
					'label'        => __( 'Library', 'acf' ),
					'instructions' => __( 'Limit the media library choice', 'acf' ),
					'type'         => 'radio',
					'name'         => 'library',
					'layout'       => 'horizontal',
					'choices'      => array(
						'all'        => __( 'All', 'acf' ),
						'uploadedTo' => __( 'Uploaded to post', 'acf' ),
					),
				)
			);

			acf_render_field_setting(
				$field,
				array(
					'label'        => __( 'Allowed file types', 'acf' ),
					'instructions' => __( 'Comma separated list. Leave blank for all types', 'acf' ),
					'type'         => 'text',
					'name'         => 'mime_types',
				)
			);
		}

		/**
		 * Renders the field settings used in the "Validation" tab, matching where ACF's own
		 * image and file fields put the same min/max width/height/size restrictions.
		 *
		 * @param array<string, mixed> $field
		 * @return void
		 */
		public function render_field_validation_settings( $field ) {

			acf_render_field_setting(
				$field,
				array(
					'label'        => __( 'Minimum', 'acf-focuspoint' ),
					'instructions' => __( 'Restrict which images can be selected.', 'acf-focuspoint' ),
					'type'         => 'text',
					'name'         => 'min_width',
					'prepend'      => __( 'Width', 'acf-focuspoint' ),
					'append'       => 'px',
				)
			);

			acf_render_field_setting(
				$field,
				array(
					'label'   => '',
					'type'    => 'text',
					'name'    => 'min_height',
					'prepend' => __( 'Height', 'acf-focuspoint' ),
					'append'  => 'px',
					'_append' => 'min_width',
				)
			);

			acf_render_field_setting(
				$field,
				array(
					'label'   => '',
					'type'    => 'text',
					'name'    => 'min_size',
					'prepend' => __( 'File size', 'acf-focuspoint' ),
					'append'  => 'MB',
					'_append' => 'min_width',
				)
			);

			acf_render_field_setting(
				$field,
				array(
					'label'        => __( 'Maximum', 'acf-focuspoint' ),
					'instructions' => __( 'Restrict which images can be selected.', 'acf-focuspoint' ),
					'type'         => 'text',
					'name'         => 'max_width',
					'prepend'      => __( 'Width', 'acf-focuspoint' ),
					'append'       => 'px',
				)
			);

			acf_render_field_setting(
				$field,
				array(
					'label'   => '',
					'type'    => 'text',
					'name'    => 'max_height',
					'prepend' => __( 'Height', 'acf-focuspoint' ),
					'append'  => 'px',
					'_append' => 'max_width',
				)
			);

			acf_render_field_setting(
				$field,
				array(
					'label'   => '',
					'type'    => 'text',
					'name'    => 'max_size',
					'prepend' => __( 'File size', 'acf-focuspoint' ),
					'append'  => 'MB',
					'_append' => 'max_width',
				)
			);
		}

		/**
		 * @param mixed $raw
		 * @return string
		 */
		private function percentage( $raw ) {

			if ( ! is_numeric( $raw ) || ! is_finite( (float) $raw ) ) {
				return '50';
			}

			return (string) min( 100, max( 0, (float) $raw ) );
		}

		/**
		 * @param array<string, mixed> $field
		 * @return void
		 */
		public function render_field( $field ) {

			if ( 'wp' === acf_get_setting( 'uploader' ) ) {
				acf_enqueue_uploader();
			}

			$field = array_merge( $this->defaults, $field );
			$value = is_array( $field['value'] ?? null ) ? $field['value'] : array();

			$id   = $value['id'] ?? '';
			$top  = $value['top'] ?? '';
			$left = $value['left'] ?? '';

			$url = '';

			if ( $id && wp_attachment_is_image( $id ) ) {
				$file = get_attached_file( $id );

				if ( $file && file_exists( $file ) ) {
					$src = wp_get_attachment_image_src( $id, $field['preview_size'] );

					if ( is_array( $src ) && ! empty( $src[0] ) ) {
						$url = $src[0];
					}
				}
			}

			$has_image  = ( '' !== $url );
			$coordinate = array(
				'top'  => $top,
				'left' => $left,
			);
			?>

			<div class="acf-focuspoint acf-image-uploader<?php echo $has_image ? ' active has-value' : ''; ?>"
				data-preview_size="<?php echo esc_attr( $field['preview_size'] ); ?>"
				data-library="<?php echo esc_attr( $field['library'] ); ?>"
				data-mime_types="<?php echo esc_attr( $field['mime_types'] ); ?>">

				<input data-name="acf-focuspoint-img-id" type="hidden" name="<?php echo esc_attr( $field['name'] ); ?>[id]" value="<?php echo esc_attr( $id ); ?>" />

				<?php foreach ( $coordinate as $axis => $raw ) : ?>
					<input data-name="acf-focuspoint-<?php echo esc_attr( $axis ); ?>" type="hidden" name="<?php echo esc_attr( $field['name'] ); ?>[<?php echo esc_attr( $axis ); ?>]" value="<?php echo esc_attr( $raw ); ?>" />
				<?php endforeach; ?>

				<div class="focuspoint-image <?php echo $has_image ? 'has-image' : 'no-image'; ?>">
					<img data-name="acf-focuspoint-img" src="<?php echo esc_url( $url ); ?>" alt="" />
					<img class="focal-point-picker" src="<?php echo esc_url( $this->settings['url'] . 'assets/images/focal-point-picker.svg' ); ?>" alt="" style="top: <?php echo esc_attr( $this->percentage( $top ) ); ?>%; left: <?php echo esc_attr( $this->percentage( $left ) ); ?>%;" />
					<div class="focuspoint-selection-layer"></div>
					<a class="acf-button-delete acf-icon -cancel acf-icon-cancel dark" data-name="remove" aria-label="<?php esc_attr_e( 'Remove', 'acf' ); ?>"></a>
				</div>

				<div class="view hide-if-value">
					<p><?php esc_html_e( 'No image selected', 'acf' ); ?> <a data-name="add" class="acf-button button" href="#"><?php esc_html_e( 'Add Image', 'acf' ); ?></a></p>
				</div>

			</div>

			<?php
		}

		/**
		 * @return void
		 */
		public function input_admin_enqueue_scripts() {

			$url     = $this->settings['url'];
			$version = $this->settings['version'];

			wp_enqueue_script( 'acffp', "{$url}assets/js/input.js", array( 'jquery', 'acf-input' ), $version, true );
			wp_enqueue_style( 'acffp', "{$url}assets/css/input.css", array( 'acf-input' ), $version );
		}

		/**
		 * @param mixed $value
		 * @param mixed $post_id
		 * @param array<string, mixed> $field
		 * @return mixed
		 */
		public function update_value( $value, $post_id, $field ) {

			if ( ! is_array( $value ) || empty( $value['id'] ) ) {
				return false;
			}

			foreach ( array( 'top', 'left' ) as $axis ) {
				$raw = $value[ $axis ] ?? '';

				if ( ! is_numeric( $raw ) || ! is_finite( (float) $raw ) ) {
					$value[ $axis ] = 50;

					continue;
				}

				if ( (float) $raw < 0 ) {
					$value[ $axis ] = 0;
				} elseif ( (float) $raw > 100 ) {
					$value[ $axis ] = 100;
				}
			}

			return $value;
		}

		/**
		 * @param bool|string $valid
		 * @param mixed $value
		 * @param array<string, mixed> $field
		 * @param string $input
		 * @return bool|string
		 */
		public function validate_value( $valid, $value, $field, $input ) {

			$id = is_array( $value ) ? ( $value['id'] ?? '' ) : '';

			if ( empty( $id ) ) {
				return empty( $field['required'] ) ? true : false;
			}

			if ( ! is_numeric( $id ) ) {
				return __( 'This is not a valid image.', 'acf-focuspoint' );
			}

			$min_width  = is_numeric( $field['min_width'] ?? '' ) ? $field['min_width'] : '';
			$min_height = is_numeric( $field['min_height'] ?? '' ) ? $field['min_height'] : '';
			$max_width  = is_numeric( $field['max_width'] ?? '' ) ? $field['max_width'] : '';
			$max_height = is_numeric( $field['max_height'] ?? '' ) ? $field['max_height'] : '';
			$min_size   = is_numeric( $field['min_size'] ?? '' ) ? $field['min_size'] : '';
			$max_size   = is_numeric( $field['max_size'] ?? '' ) ? $field['max_size'] : '';

			if ( $min_width || $min_height || $max_width || $max_height ) {
				$src = wp_get_attachment_image_src( $id, 'full' );

				if ( is_array( $src ) ) {
					$width  = (int) ( $src[1] ?? 0 );
					$height = (int) ( $src[2] ?? 0 );

					if ( $min_width && $width < (int) $min_width ) {
						return sprintf( __( 'Image width must be at least %dpx.', 'acf-focuspoint' ), (int) $min_width );
					}

					if ( $min_height && $height < (int) $min_height ) {
						return sprintf( __( 'Image height must be at least %dpx.', 'acf-focuspoint' ), (int) $min_height );
					}

					if ( $max_width && $width > (int) $max_width ) {
						return sprintf( __( 'Image width must not exceed %dpx.', 'acf-focuspoint' ), (int) $max_width );
					}

					if ( $max_height && $height > (int) $max_height ) {
						return sprintf( __( 'Image height must not exceed %dpx.', 'acf-focuspoint' ), (int) $max_height );
					}
				}
			}

			if ( $min_size || $max_size ) {
				$file  = get_attached_file( $id );
				$bytes = ( $file && file_exists( $file ) ) ? filesize( $file ) : false;

				if ( false !== $bytes ) {
					if ( $min_size && $bytes < (float) $min_size * MB_IN_BYTES ) {
						return sprintf( __( 'File size must be at least %s.', 'acf-focuspoint' ), size_format( (float) $min_size * MB_IN_BYTES, 2 ) );
					}

					if ( $max_size && $bytes > (float) $max_size * MB_IN_BYTES ) {
						return sprintf( __( 'File size must not exceed %s.', 'acf-focuspoint' ), size_format( (float) $max_size * MB_IN_BYTES, 2 ) );
					}
				}
			}

			return $valid;
		}
	}

	new acffp_acf_field_focuspoint( $this->settings );

endif;
