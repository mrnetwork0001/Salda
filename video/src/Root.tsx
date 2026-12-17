import React from "react";
import { Composition, Still } from "remotion";
import { Film } from "./Film";
import { Poster } from "./Poster";
import { Thumbnail } from "./Thumb";
import { T } from "./timing";

export const Root: React.FC = () => (
  <>
    <Composition id="Salda" component={Film} durationInFrames={T.totalFrames} fps={T.fps} width={1920} height={1080} />
    <Still id="Poster" component={Poster} width={1920} height={1080} />
    <Still id="Thumbnail" component={Thumbnail} width={1920} height={1080} defaultProps={{ light: false }} />
    <Still id="ThumbnailLight" component={Thumbnail} width={1920} height={1080} defaultProps={{ light: true }} />
  </>
);
