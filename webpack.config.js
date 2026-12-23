const defaultConfig = require('@wordpress/scripts/config/webpack.config');
const ESLintPlugin = require('eslint-webpack-plugin');
const path = require('path');

const plugins = defaultConfig.plugins.filter(p => {
	if (Object.values(p).length === 2 && Object.values(p)?.[1]['filename'] && Object.values(p)?.[1]['filename'] === '[name]-rtl.css') {
		return false;
	}
	return true;
});

// wordpress.org: the free plugin must not load fonts from a remote server on its
// own. The shared bpl-tools dashboard stylesheet imports Lato/Roboto from Google
// Fonts; drop that @import from our built CSS so the dashboard uses system fonts.
class StripRemoteFontImports {
	apply(compiler) {
		const { Compilation, sources } = compiler.webpack;
		compiler.hooks.thisCompilation.tap('StripRemoteFontImports', (compilation) => {
			compilation.hooks.processAssets.tap({ name: 'StripRemoteFontImports', stage: Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE + 1 }, (assets) => {
				for (const name of Object.keys(assets)) {
					if (!name.endsWith('.css')) {
						continue;
					}
					const css = assets[name].source().toString();
					const stripped = css.replace(/@import\s+url\(\s*['"]?https?:\/\/fonts\.googleapis\.com[^)]*\)\s*;?/g, '');
					if (stripped !== css) {
						compilation.updateAsset(name, new sources.RawSource(stripped));
					}
				}
			});
		});
	}
}

// Drops CSS selectors that come from the shared bpl-tools stylesheets but must
// not ship in the free plugin. A rule left with no selector is removed; a rule
// that also targets other selectors keeps those. Temporary until bpl-tools
// itself changes (see WPORG-AUDIT.md, items 6 and 8).
//
// wordpress.org: no Pro-lock styling (the "Pro" label next to locked controls,
// the "premium" notice); free never renders those classes.
const PRO_LOCK_SELECTOR = /\.(labelPro|bplProIdentifier|bPlProBadge)\b|\.bPlNotice\.premium\b/;
// wordpress.org: the dashboard must not hide other plugins' or core admin notices.
// bpl-tools/Admin/style.scss hides every .notice (and the Freemius ones) on any
// page that loads the dashboard CSS. Only these exact, unscoped selectors go;
// notice styling scoped inside the dashboard stays.
const HIDE_NOTICES_SELECTOR = /^(\.notice|\.fs-notice|\.fs-has-title|\.fs_notice_board|div\.fs-notice\.(promotion|success|updated))$/;
// wordpress.org: no unused upsell styling. bpl-tools ships the "on sale" inspector line, the
// Pro Plan badge; the free plugin renders neither. (The header's "Upgrade Pro" icon and
// "Our Plugins" link are rendered, so their styles stay.)
// The Pricing page's multi-plan licence switcher is not rendered either. (.fcPlanPro stays: the
// Feature Comparison page shows the Free and Pro columns.)
const UPSELL_SELECTOR = /\.onSale\b|\.planBadge\.isPro\b|\.pricingLicense(Switcher|Btn)\b|\.pricingMultiPlanFeatures\b|\.pricingFeatureCheck\b/;
// wordpress.org: no dead code. Styles the shared bpl-tools stylesheets ship for parts this plugin
// never renders (no shipped JS or PHP prints these classes, not even as built names): the video
// modal, loading states, the Blocks manager toggles, the uninstall "Danger Zone", and editor
// helpers (tab panels, toolbars, item lists, rate-us, flex helpers, custom popovers, the box
// control's side labels and its gap variant).
const DEAD_SELECTOR = /\.(bPlDashboardContainer|bPlDashboardButtons|bPlVideoModal\w*|closeModal|bPlDashboardPricingLoading|pricingLoadingSpinner|bPlDashboardFeatureCompareLoading|fcSpinner|bPlDashboardBlocksToast|toggleSwitch|blockRequiredBadge|blocksSearch|activeAllBtn|deActiveAllBtn|noBlocksFound|settingsStatus\w*|dangerZone|isArmed|dangerBadge|settingsCardBody|cleanupLabel|cleanupList|cleanupDot|settingsWarn|settingsToast|settingsConfirmModal|confirm(Backdrop|Content|Icon|Close|Body|Callout|Field|Cancel|Action)|bPlNowEditing|bPlTabPanel|bPlAutoTab|activeTab|bPlToolbar|helpTooltip|bplItemTitle|addItem|itemAction|duplicateItem|removeItem|rateUs|flex[1-6]|bPlCustomPopover(Wrapper|Children)|bPlColorPopover|bPlInspectorInfo|helpItem|bPl-icon-library-iconCategory|bPl-icon-singleCategory|sideLabel)(?![\w-])|\.sides\.gap(?![\w-])|\.bPlAdvertiseCard \.badge(?![\w-])|\.block\.disabled\b/;
// bpl-tools Button styles for variants this plugin never renders: every bpl-tools Button it bundles
// uses the default "primary" variant, with no size, "white" or "outline" class. (Core's Button uses
// is-secondary / is-small, not these classes.)
const DEAD_BUTTON_SELECTOR = /\.bPlButton[^\s,]*\.(variant-(danger|secondary)|size-(medium|small)|white|outline)(?![\w-])/;
// Spacing helpers no markup uses (kept: mt5, mt10, mt20, mb5). Update this list if a later version
// starts using one of them.
const DEAD_UTILITY_SELECTOR = /^\.(gap(0|3|5|10|15|20|35)|mt(0|3|15|30|35)|mb(0|3|10|15|20|30|35)|ml\d+|mr\d+)$/;
// Dashboard bundle only: the "More in Pro" gallery modal exists only in the block editor, and the
// changelog entries use only the "fix" and "update" types.
const DEAD_IN_DASHBOARD = /\.abbProGallery(Modal|__intro|__footer)(?![\w-])|\.changelog\.(security|improvement|fixing)(?![\w-])/;
// wordpress.org: no global rules for another product's names. bpl-tools colours every block icon
// with the shared class svg.bPlBlockIcon; ours has its own class and rule (src/editor.scss).
const SHARED_ICON_SELECTOR = /svg\.bPlBlockIcon\b/;
const STRIP_SELECTOR = (s, file = '') => PRO_LOCK_SELECTOR.test(s) || UPSELL_SELECTOR.test(s) || DEAD_SELECTOR.test(s) || DEAD_BUTTON_SELECTOR.test(s) || DEAD_UTILITY_SELECTOR.test(s.trim()) || (file.startsWith('admin-dashboard') && DEAD_IN_DASHBOARD.test(s)) || SHARED_ICON_SELECTOR.test(s) || HIDE_NOTICES_SELECTOR.test(s.trim());
class StripSelectors {
	apply(compiler) {
		const { Compilation, sources } = compiler.webpack;
		const postcss = require('postcss');
		compiler.hooks.thisCompilation.tap('StripSelectors', (compilation) => {
			compilation.hooks.processAssets.tap({ name: 'StripSelectors', stage: Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE + 1 }, (assets) => {
				for (const name of Object.keys(assets)) {
					if (!name.endsWith('.css')) {
						continue;
					}
					const css = assets[name].source().toString();
					if (!PRO_LOCK_SELECTOR.test(css) && !UPSELL_SELECTOR.test(css) && !DEAD_SELECTOR.test(css) && !DEAD_BUTTON_SELECTOR.test(css) && !/\.(gap|mt|mb|ml|mr)\d/.test(css) && !SHARED_ICON_SELECTOR.test(css) && !/notice/.test(css) && !(name.startsWith('admin-dashboard') && DEAD_IN_DASHBOARD.test(css))) {
						continue;
					}
					const root = postcss.parse(css);
					let changed = false;
					root.walkRules((rule) => {
						const keep = rule.selectors.filter((s) => !STRIP_SELECTOR(s, name));
						changed = changed || keep.length !== rule.selectors.length;
						if (!keep.length) {
							rule.remove();
						} else if (keep.length !== rule.selectors.length) {
							rule.selectors = keep;
						}
					});
					// Drop @media / @supports blocks left empty.
					root.walkAtRules((at) => {
						if (at.nodes && !at.nodes.length) {
							at.remove();
						}
					});
					if (changed) {
						compilation.updateAsset(name, new sources.RawSource(root.toString()));
					}
				}
			});
		});
	}
}

// wordpress.org: CSS must not style things outside the plugin. The shared bpl-tools
// stylesheets add global, unprefixed rules. At build time:
// - the spacing helpers (.mt10, .gap5 …) are scoped to our own UI: .alertboxblock-ui (the block
//   sidebar, see Settings.js) plus the popovers and modals our controls open outside it (bpl-tools
//   dropdowns, the icon library, the "More in Pro" gallery), or #abbDashboard (Help & Demos page);
// - .dashboardBlocks (Blocks page) and .isFeatured (Pricing page) are scoped to #abbDashboard;
// - rules that change the whole block editor layout are dropped.
const UTILITY_SELECTOR = /^\.(gap|mt|mb|ml|mr)\d+$/;
const EDITOR_WIDE_SELECTOR = /^(\.edit-post-visual-editor \.editor-styles-wrapper|\.block-editor-block-list__block\[data-align=["']?full["']?\]|\.wp-block\[data-align=["']?full["']?\]|\.components-button\.has-icon \.dashicon)$/;
const EDITOR_SCOPE = ':is(.alertboxblock-ui,.bPlDropdownPopover,.bPlIconLibraryModal,.abbProGalleryModal)';
class ScopeSharedCSS {
	apply(compiler) {
		const { Compilation, sources } = compiler.webpack;
		const postcss = require('postcss');
		compiler.hooks.thisCompilation.tap('ScopeSharedCSS', (compilation) => {
			compilation.hooks.processAssets.tap({ name: 'ScopeSharedCSS', stage: Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE + 2 }, (assets) => {
				for (const name of Object.keys(assets)) {
					if (!name.endsWith('.css')) {
						continue;
					}
					const scope = name.startsWith('admin-dashboard') ? '#abbDashboard' : EDITOR_SCOPE;
					const root = postcss.parse(assets[name].source().toString());
					let changed = false;
					root.walkRules((rule) => {
						if (rule.parent && rule.parent.type === 'atrule' && /keyframes/i.test(rule.parent.name)) {
							return;
						}
						const next = rule.selectors
							.filter((s) => !EDITOR_WIDE_SELECTOR.test(s.trim()))
							.map((s) => {
								const sel = s.trim();
								if (UTILITY_SELECTOR.test(sel)) {
									return `${scope} ${sel}`;
								}
								// The dashboard's colour variables live on its own root, not on :root.
								if (':root' === sel && name.startsWith('admin-dashboard')) {
									return '#abbDashboard';
								}
								if (sel.startsWith('.dashboardBlocks') || sel.startsWith('.isFeatured')) {
									return `#abbDashboard ${sel}`;
								}
								return s;
							});
						if (next.join() !== rule.selectors.join()) {
							changed = true;
							if (!next.length) {
								rule.remove();
							} else {
								rule.selectors = next;
							}
						}
					});
					root.walkAtRules((at) => {
						if (at.nodes && !at.nodes.length) {
							at.remove();
						}
					});
					if (changed) {
						compilation.updateAsset(name, new sources.RawSource(root.toString()));
					}
				}
			});
		});
	}
}

// wordpress.org: CSS animation names are global too. Give every @keyframes from the shared
// bpl-tools stylesheets that has no prefix of ours (e.g. "open", "bPlLoadingSpin") the
// alertboxblock- prefix, and rename the animation declarations that use it in the same file.
const OWN_KEYFRAMES = /^(alertboxblock|abbPromo)/;
class PrefixKeyframes {
	apply(compiler) {
		const { Compilation, sources } = compiler.webpack;
		const postcss = require('postcss');
		compiler.hooks.thisCompilation.tap('PrefixKeyframes', (compilation) => {
			compilation.hooks.processAssets.tap({ name: 'PrefixKeyframes', stage: Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE + 3 }, (assets) => {
				for (const name of Object.keys(assets)) {
					if (!name.endsWith('.css')) {
						continue;
					}
					const css = assets[name].source().toString();
					if (!/@keyframes/.test(css)) {
						continue;
					}
					const root = postcss.parse(css);
					const renamed = new Map();
					root.walkAtRules(/keyframes$/i, (at) => {
						const old = at.params.trim();
						if (!OWN_KEYFRAMES.test(old)) {
							const next = `alertboxblock-${old}`;
							renamed.set(old, next);
							at.params = next;
						}
					});
					root.walkDecls(/^(-webkit-)?animation(-name)?$/i, (decl) => {
						decl.value = decl.value.split(',').map((part) => part.replace(/[A-Za-z_][\w-]*/g, (word) => renamed.get(word) || word)).join(',');
					});
					// No dead code: drop @keyframes no rule in this file uses any more (their rules were
					// stripped above). No script sets an animation by name.
					const used = new Set();
					root.walkDecls(/^(-webkit-)?animation(-name)?$/i, (decl) => {
						(decl.value.match(/[A-Za-z_][\w-]*/g) || []).forEach((word) => used.add(word));
					});
					let dropped = false;
					root.walkAtRules(/keyframes$/i, (at) => {
						if (!used.has(at.params.trim())) {
							at.remove();
							dropped = true;
						}
					});
					if (!renamed.size && !dropped) {
						continue;
					}
					compilation.updateAsset(name, new sources.RawSource(root.toString()));
				}
			});
		});
	}
}

// wordpress.org: class names need the plugin's own prefix. The shared bpl-tools components and
// stylesheets use bPl… / bpl… class names (bPlDropdownPopover, bPlPanelBody, bPlIconLibrary…) that
// every bPlugins plugin shares, so one plugin's stylesheet could restyle another's controls. After
// the steps above, rename them in this plugin's built CSS and JS together, so markup and styles
// still match: bPlDropdownPopover → abbUiDropdownPopover, --bpl-dashboard-* → --abbUi-dashboard-*.
// bpl-tools itself is not changed. Untouched: the chunk files bpl-icons-*.js and plain text such as
// "bPlugins" or "bpl-tools" (the names need a capital letter or "-"/"_" right after the prefix).
// No saved post content uses these classes (the block is rendered by PHP; save() returns null).
const SHARED_CLASS = /(^|[^A-Za-z0-9_$])(?:bPl(?=[A-Z_-])|bpl(?=[A-Z]))/g;
const SHARED_VAR = /--bpl-/g;
class RenameSharedClasses {
	apply(compiler) {
		const { Compilation, sources } = compiler.webpack;
		compiler.hooks.thisCompilation.tap('RenameSharedClasses', (compilation) => {
			compilation.hooks.processAssets.tap({ name: 'RenameSharedClasses', stage: Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE + 4 }, (assets) => {
				for (const name of Object.keys(assets)) {
					if (!/\.(css|js)$/.test(name)) {
						continue;
					}
					const code = assets[name].source().toString();
					const next = code.replace(SHARED_CLASS, '$1abbUi').replace(SHARED_VAR, '--abbUi-');
					if (next !== code) {
						compilation.updateAsset(name, new sources.RawSource(next));
					}
				}
			});
		});
	}
}

// wordpress.org: every PHP file needs the ABSPATH guard. wp-scripts writes the
// *.asset.php files as "<?php return array(...);" without one; add it once they
// exist (they are emitted at the ANALYSE stage, so run at REPORT, later).
const ABSPATH_GUARD = "if ( ! defined( 'ABSPATH' ) ) { exit; }";
class GuardAssetPhp {
	apply(compiler) {
		const { Compilation, sources } = compiler.webpack;
		compiler.hooks.thisCompilation.tap('GuardAssetPhp', (compilation) => {
			compilation.hooks.processAssets.tap({ name: 'GuardAssetPhp', stage: Compilation.PROCESS_ASSETS_STAGE_REPORT }, (assets) => {
				for (const name of Object.keys(assets)) {
					if (!name.endsWith('.asset.php')) {
						continue;
					}
					const php = assets[name].source().toString();
					if (php.startsWith('<?php') && !php.includes('ABSPATH')) {
						compilation.updateAsset(name, new sources.RawSource(php.replace(/^<\?php\s*/, `<?php ${ABSPATH_GUARD} `)));
					}
				}
			});
		});
	}
}

const PUBLIC_IMAGES = path.resolve(__dirname, 'public/images');

module.exports = {
  ...defaultConfig,
  entry: {
    ...defaultConfig.entry(),
    "admin-dashboard": "./src/admin/dashboard.js",
    "admin-post": "./src/admin/post.js",
    "admin-promo": "./src/admin/promo/index.js",
  },
  plugins: [
    ...plugins,
    new ESLintPlugin(),
    new StripRemoteFontImports(),
    new StripSelectors(),
    new ScopeSharedCSS(),
    new PrefixKeyframes(),
    new RenameSharedClasses(),
    new GuardAssetPhp(),
  ],
  // Files imported from ../bpl-tools resolve their packages from this plugin's
  // node_modules first, so `npm ci` here is all a rebuild needs (bpl-tools only
  // has to be checked out next to this folder; see readme.txt "Source code").
  resolve: {
    ...defaultConfig.resolve,
    modules: [ path.resolve( __dirname, 'node_modules' ), 'node_modules' ],
  },
  module: {
    ...defaultConfig.module,
    rules: [
      // wp-scripts copies imported images into build/images/. Pictures from
      // public/images/ already ship there, so they are not copied: the import
      // gives their URL in public/images/ (build/../public/images/...), and each
      // picture ships once.
      ...defaultConfig.module.rules.map((rule) =>
        rule.type === 'asset/resource' && String(rule.test).includes('webp')
          ? { ...rule, exclude: PUBLIC_IMAGES }
          : rule
      ),
      {
        test: /\.(png|jpe?g|gif|webp)$/i,
        include: PUBLIC_IMAGES,
        type: 'asset/resource',
        generator: { emit: false, filename: '../[path][name][ext]' },
      },
      // wordpress.org: no generic ids on the page. The Icon Library data gives every Bootstrap
      // icon an id on its outer <svg>; drop it in this plugin's built copy
      // (build-tools/strip-icon-ids-loader.js). bpl-tools is not changed.
      {
        test: /\.json$/,
        include: path.resolve( __dirname, '../bpl-tools/Components/IconLibrary/icons' ),
        use: path.resolve( __dirname, 'build-tools/strip-icon-ids-loader.js' ),
      },
      // wordpress.org: every translatable string needs this plugin's text domain.
      // bpl-tools calls __() without one; add it before Babel compiles the file
      // (build-tools/add-text-domain-loader.js). Runs on our own src too, as a
      // safety net.
      {
        test: /\.jsx?$/,
        enforce: 'pre',
        include: [ path.resolve( __dirname, '../bpl-tools' ), path.resolve( __dirname, 'src' ) ],
        exclude: /node_modules/,
        use: {
          loader: path.resolve( __dirname, 'build-tools/add-text-domain-loader.js' ),
          options: { domain: 'alert-box-block' },
        },
      },
      // wordpress.org: no premium branches in the free build. The bpl-tools
      // dashboard branches on an isPremium prop that is always false here; make
      // it a constant so the minifier drops those branches
      // (build-tools/strip-premium-loader.js).
      {
        test: /\.jsx?$/,
        enforce: 'pre',
        include: [ path.resolve( __dirname, '../bpl-tools' ), path.resolve( __dirname, 'src' ) ],
        exclude: /node_modules/,
        use: { loader: path.resolve( __dirname, 'build-tools/strip-premium-loader.js' ) },
      },
    ],
  },
  optimization: {},
};
