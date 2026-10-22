// Xcode 27 refuses pod targets below iOS 15, and a few dependencies (react-native-maps, async-storage) still
// declare older ones for their resource bundles. Raise every pod target to the app's minimum after install.
const { withPodfile } = require("expo/config-plugins");

const MARKER = "# withPodsDeploymentTarget";

module.exports = function withPodsDeploymentTarget(config) {
    return withPodfile(config, (config) => {
        const podfile = config.modResults;
        if (!podfile.contents.includes(MARKER)) {
            podfile.contents = podfile.contents.replace(
                /post_install do \|installer\|\n/,
                `$&    ${MARKER}
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |build_config|
        if build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'].to_f < 15.1
          build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.1'
        end
      end
    end
`
            );
        }
        return config;
    });
};
