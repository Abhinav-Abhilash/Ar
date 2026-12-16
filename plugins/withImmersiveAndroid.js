const { AndroidConfig, withAndroidStyles } = require("expo/config-plugins");

/**
 * Configures full-screen edge-to-edge immersive theme attributes on Android.
 */
const withImmersiveAndroid = (config) => {
  return withAndroidStyles(config, (modConfig) => {
    const parent = AndroidConfig.Styles.getAppThemeGroup();
    let styles = modConfig.modResults;

    styles = AndroidConfig.Styles.assignStylesValue(styles, {
      add: true,
      parent,
      name: "android:windowFullscreen",
      value: "true",
    });

    styles = AndroidConfig.Styles.assignStylesValue(styles, {
      add: true,
      parent,
      name: "android:windowLayoutInDisplayCutoutMode",
      value: "shortEdges",
    });

    modConfig.modResults = styles;
    return modConfig;
  });
};

module.exports = withImmersiveAndroid;
