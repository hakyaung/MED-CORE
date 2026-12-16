import React from "react";
import { Composition } from "remotion";
import { MedCore } from "./MedCore";
import { DURATION, FPS, H, W } from "./timeline";

export const RemotionRoot: React.FC = () => (
  <Composition id="MedCore" component={MedCore} durationInFrames={DURATION} fps={FPS} width={W} height={H} />
);
