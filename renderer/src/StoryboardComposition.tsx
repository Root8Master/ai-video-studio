import {
  Composition,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  Img,
} from "remotion";

import scene01 from "./assets/scene01_discovery.jpg";
import scene02 from "./assets/scene02_decision.jpg";
import scene03 from "./assets/scene03_rain.jpg";
import scene04 from "./assets/scene04_new_life.jpg";
import scene05 from "./assets/scene05_bloom.jpg";
import scene06 from "./assets/scene06_ending.jpg";

const DEFAULT_FPS = 30;
const DEFAULT_WIDTH = 1080;
const DEFAULT_HEIGHT = 1920;
const TRANSITION_SECONDS = 0.5;

type Scene = {
  src?: string;
  title: string;
  startSeconds: number;
  endSeconds: number;
};

type InputScene = {
  title?: string;
  on_screen_text?: string;
  duration_seconds?: number;
  image?: string;
};

type Props = { scenes?: InputScene[] };

const SCENES: Scene[] = [
  { src: scene01, title: "The Discovery", startSeconds: 0, endSeconds: 5 },
  { src: scene02, title: "The Decision", startSeconds: 5, endSeconds: 10 },
  { src: scene03, title: "The Rain", startSeconds: 10, endSeconds: 15 },
  { src: scene04, title: "New Life", startSeconds: 15, endSeconds: 21 },
  { src: scene05, title: "The Bloom", startSeconds: 21, endSeconds: 26 },
  { src: scene06, title: "The Ending", startSeconds: 26, endSeconds: 30 },
];

// Database scenes override the demo scenes above.
const buildScenes = (input?: InputScene[]): Scene[] => {
  if (!input?.length) return SCENES;
  let t = 0;
  return input.map((s) => {
    const startSeconds = t;
    t += s.duration_seconds && s.duration_seconds > 0 ? s.duration_seconds : 5;
    return {
      src: s.image ? staticFile(s.image) : undefined,
      title: s.on_screen_text || s.title || "",
      startSeconds,
      endSeconds: t,
    };
  });
};

const totalFrames = (scenes: Scene[]) =>
  Math.round(scenes[scenes.length - 1].endSeconds * DEFAULT_FPS);
const TRANSITION_FRAMES = TRANSITION_SECONDS * DEFAULT_FPS; // 15 frames

const SceneFrame = (props: {
  src?: string;
  title: string;
  scale: number;
  opacity: number;
  width: number;
  height: number;
}) => {
  const { src, title, scale, opacity, width, height } = props;

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width,
        height,
        backgroundColor: "#000000",
        opacity,
        transform: `scale(${scale})`,
        transformOrigin: "center",
        overflow: "hidden",
      }}
    >
      {src ? (
        <Img src={src} style={{ width, height, objectFit: "cover" }} />
      ) : (
        <div style={{ width, height, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 72, textAlign: "center" }}>
          {title}
        </div>
      )}
    </div>
  );
};

export const StoryboardComposition = () => {
  return (
    <Composition
      id="StoryboardComposition"
      component={SceneSequence}
      durationInFrames={totalFrames(SCENES)}
      defaultProps={{} as Props}
      calculateMetadata={({ props }) => ({
        durationInFrames: totalFrames(buildScenes((props as Props).scenes)),
      })}
      fps={DEFAULT_FPS}
      width={DEFAULT_WIDTH}
      height={DEFAULT_HEIGHT}
    />
  );
};

const SceneSequence = (props: Props) => {
  const scenes = buildScenes(props.scenes);
  const frame = useCurrentFrame();
  const fps = DEFAULT_FPS;
  const { width, height } = useVideoConfig();

  return (
    <div style={{ position: "relative", width, height }}>
      {scenes.map((scene, index) => {
        const sceneStartFrame = scene.startSeconds * fps;
        const sceneEndFrame = scene.endSeconds * fps;

        // Extend active window for crossfade transitions
        const fadeFrames = TRANSITION_FRAMES;
        const activeStart = Math.max(
          0,
          sceneStartFrame - (index > 0 ? fadeFrames : 0),
        );
        const activeEnd = Math.min(
          totalFrames(scenes),
          sceneEndFrame + (index < scenes.length - 1 ? fadeFrames : 0),
        );

        const isActive = frame >= activeStart && frame < activeEnd;
        if (!isActive) return null;

        // Scene progress (0 to 1 within the scene's own duration)
        const sceneDurationFrames = sceneEndFrame - sceneStartFrame;
        const sceneProgress =
          (frame - sceneStartFrame) / sceneDurationFrames;
        const clampedProgress = Math.max(0, Math.min(1, sceneProgress));

        // Slow push-in: scale from 1.00 to 1.06 over scene duration
        const scale = 1.0 + 0.06 * clampedProgress;

        // Crossfade opacity
        let opacity = 1.0;

        // Fade in at start (not first scene)
        if (index > 0 && frame < sceneStartFrame) {
          opacity = (frame - activeStart) / fadeFrames;
        }

        // Fade out at end (not last scene)
        if (index < scenes.length - 1 && frame > sceneEndFrame) {
          opacity = 1.0 - (frame - sceneEndFrame) / fadeFrames;
        }

        const safeOpacity = Math.max(0, Math.min(1, opacity));

        return (
          <SceneFrame
            key={index}
            title={scene.title}
            src={scene.src}
            scale={scale}
            opacity={safeOpacity}
            width={width}
            height={height}
          />
        );
      })}
    </div>
  );
};

