const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Add ONNX and 3D model support
config.resolver.assetExts.push("onnx", "glb", "gltf", "vrx");

module.exports = config;

