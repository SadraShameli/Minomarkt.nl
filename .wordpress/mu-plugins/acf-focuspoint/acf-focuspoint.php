<?php
/*
Plugin Name: ACF: FocusPoint
Plugin URI: https://github.com/ooksanen/acf-focuspoint
Description: Adds a new "FocusPoint" field type to Advanced Custom Fields allowing users to select a focal point on images.
Version: 2.0.2
Author: Oskari Oksanen
License: GPLv2 or later
License URI: http://www.gnu.org/licenses/gpl-2.0.html

Fork of the archived https://github.com/ooksanen/acf-focuspoint (v1.2.0, last released 2021-07-13).
Rebuilt on the ACF 6.x field API so the field initialises in ACF Blocks V2 and V3.
*/

declare(strict_types=1);

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

if ( ! class_exists( 'acffp_acf_plugin_focuspoint' ) ) :

	class acffp_acf_plugin_focuspoint {

		/** @var array<string, string> */
		public $settings;

		public function __construct() {

			$this->settings = array(
				'version' => '2.0.2',
				'url'     => plugin_dir_url( __FILE__ ),
				'path'    => plugin_dir_path( __FILE__ ),
			);

			add_action( 'acf/include_field_types', array( $this, 'include_field' ) );
		}

		/**
		 * @return void
		 */
		public function include_field() {

			$file = $this->settings['path'] . 'fields/class-acffp-acf-field-focuspoint-v5.php';

			if ( ! file_exists( $file ) ) {
				return;
			}

			include_once $file;
		}
	}

	new acffp_acf_plugin_focuspoint();

endif;
