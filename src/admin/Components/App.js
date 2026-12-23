// The Base components render plan data the plugin already has: nothing is requested from
// the bPlugins API, and buy buttons open the Freemius hosted checkout in a new tab.
import PricingBase from '../../../../bpl-tools/Admin/Pricing/Base';
import FeatureCompareBase from '../../../../bpl-tools/Admin/FeatureCompare/Base';
// Other bPlugins products from a bundled list; each card only links to WordPress's own install
// or Plugins screen (nothing is installed or activated by this page, nothing is requested online).
import OurPlugins from '../../../../bpl-tools/Admin/OurPlugins';

// Only plugins that are open on WordPress.org (the others in the bundled list are closed for
// review, so their install screen would find nothing). Same list as Section Collection.
const OUR_PLUGIN_SLUGS = ['3d-viewer', 'html5-video-player', 'pdf-poster', 'advance-custom-html', 'document-emberdder', 'b-carousel-block', 'embed-lottie-player'];

import Layout from './Layout';
import Welcome from './Welcome';
import Blocks from './Blocks';
import ProFeatures from './ProFeatures';
import Settings from './Settings';
import { pricingInfo, proProduct, featureCompareInfo } from '../utils/data';
import { useHashRoute } from '../utils/hashRoute';

const App = (props) => {
	// #/welcome, #/blocks … (see utils/hashRoute.js). The Blocks page lists every live demo as a
	// new-tab link; the old #/demos address opens it.
	const route = useHashRoute();

	let page;
	switch (route) {
		case 'blocks':
			page = <Blocks {...props} />;
			break;
		case 'pro-features':
			page = <ProFeatures {...props} />;
			break;
		case 'pricing':
			page = <PricingBase pricingInfo={pricingInfo} options={{}} product={proProduct} />;
			break;
		case 'feature-comparison':
			page = <FeatureCompareBase {...props} {...featureCompareInfo} plans={['free', 'pro']} product={proProduct} />;
			break;
		case 'settings':
			page = <Settings {...props} />;
			break;
		case 'our-plugins':
			page = <OurPlugins slug={props.slug} slugs={OUR_PLUGIN_SLUGS} />;
			break;
		default:
			page = <Welcome {...props} />;
	}

	return <Layout {...props} route={route}>{page}</Layout>;
};
export default App;
