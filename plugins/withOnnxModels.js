const fs = require("fs");
const path = require("path");
const {
  IOSConfig,
  withDangerousMod,
  withPlugins,
  withXcodeProject,
} = require("expo/config-plugins");

function getOnnxModelFiles(projectRoot) {
  const srcDir = path.join(projectRoot, "assets", "models");
  if (!fs.existsSync(srcDir)) {
    return [];
  }
  return fs
    .readdirSync(srcDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".onnx"))
    .map((entry) => ({
      name: entry.name,
      srcPath: path.join(srcDir, entry.name),
    }));
}

/**
 * Copies `assets/models/*.onnx` into `android/app/src/main/assets/models/`
 * so `@reactvision/react-viro-onnx` resolves `models/<name>.onnx` from native Android assets.
 */
const withOnnxModelsAndroid = (config) => {
  return withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const files = getOnnxModelFiles(modConfig.modRequest.projectRoot);
      if (files.length === 0) {
        console.warn(
          "[withOnnxModels] No .onnx files found in assets/models; skipping Android asset copy."
        );
        return modConfig;
      }

      const destDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "assets",
        "models"
      );
      fs.mkdirSync(destDir, { recursive: true });

      for (const file of files) {
        fs.copyFileSync(file.srcPath, path.join(destDir, file.name));
      }

      return modConfig;
    },
  ]);
};

/**
 * Copies `assets/models/*.onnx` into the iOS app folder and registers each file
 * in Xcode's Copy Bundle Resources build phase.
 */
const withOnnxModelsIos = (config) => {
  return withXcodeProject(config, (modConfig) => {
    const projectRoot = modConfig.modRequest.projectRoot;
    const files = getOnnxModelFiles(projectRoot);
    if (files.length === 0) {
      return modConfig;
    }

    const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
    const iosTargetDir = path.join(modConfig.modRequest.platformProjectRoot, projectName);
    fs.mkdirSync(iosTargetDir, { recursive: true });

    const project = modConfig.modResults;
    for (const file of files) {
      const destPath = path.join(iosTargetDir, file.name);
      fs.copyFileSync(file.srcPath, destPath);

      const relativeFilePath = path.posix.join(projectName, file.name);
      if (!project.hasFile(relativeFilePath)) {
        IOSConfig.XcodeUtils.addResourceFileToGroup({
          filepath: relativeFilePath,
          groupName: projectName,
          isBuildFile: true,
          project,
        });
      }
    }

    return modConfig;
  });
};

const withOnnxModels = (config) => {
  return withPlugins(config, [withOnnxModelsAndroid, withOnnxModelsIos]);
};

module.exports = withOnnxModels;
