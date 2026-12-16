import { Config } from "@remotion/cli/config";

Config.setEntryPoint("./src/index.ts");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setCodec("h264");
Config.setCrf(18);
Config.setPixelFormat("yuv420p");
// WebGL(Three.js)을 GPU로 렌더링
Config.setChromiumOpenGlRenderer("angle");
Config.setOverwriteOutput(true);
