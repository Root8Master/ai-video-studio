import {
  Composition,
  interpolate,
  registerRoot,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

import { scenes } from "./render_scenes";

export interface StoryboardScene {
  scene_id: number;
  order: number;
  title: string;
  narrative_purpose?: string;
  start_time_seconds?: number;
  duration_seconds?: number;
  narration?: string;
  dialogue?: string;
  character_refs?: number[];
  character_expressions?: Record<string, string>;
  character_poses?: Record<string, string>;
  background_ref?: number;
  prop_refs?: number[];
  shot_type?: string;
  framing?: string;
  camera_movement?: string;
  on_screen_text?: string;
  entry_transition?: string;
  exit_transition?: string;
  audio_cue?: string;
  visual_description?: string;
  production_notes?: string;
}

const DEFAULT_FPS = 30;
const DEFAULT_WIDTH = 1080;
const DEFAULT_HEIGHT = 1920;

function calculateTotalFrames(scenes: StoryboardScene[], fps: number): number {
  let totalSeconds = 0;
  for (const scene of scenes) {
    const duration = scene.duration_seconds ?? 0;
    if (duration < 0) {
      throw new Error(`Scene ${scene.scene_id} has negative duration: ${duration}`);
    }
    if (duration === 0) {
      throw new Error(`Scene ${scene.scene_id} has zero-length duration`);
    }
    totalSeconds += duration;
  }
  return Math.round(totalSeconds * fps);
}

function getSceneStartFrame(
  scenes: StoryboardScene[],
  sceneIndex: number,
  fps: number,
): number {
  let frames = 0;
  for (let i = 0; i < sceneIndex; i++) {
    const duration = scenes[i].duration_seconds ?? 0;
    frames += Math.round(duration * fps);
  }
  return frames;
}

function getSceneDurationFrames(
  scene: StoryboardScene,
  fps: number,
): number {
  return Math.round((scene.duration_seconds ?? 0) * fps);
}

function CharacterRig(props: {
  expression: string;
  pose: string;
  x: number;
  y: number;
  scale: number;
  palette: string[];
}) {
  const { expression, pose, x, y, scale, palette } = props;
  const primaryColor = palette[0] ?? "#FF5733";
  const secondaryColor = palette[1] ?? "#333333";

  let mouthPath = "";
  let eyebrowLeft = "";
  let eyebrowRight = "";

  switch (expression) {
    case "happy":
      mouthPath = "M 20 30 Q 25 35 30 30";
      eyebrowLeft = "M 15 15 Q 20 12 25 15";
      eyebrowRight = "M 35 15 Q 30 12 35 15";
      break;
    case "sad":
      mouthPath = "M 20 35 Q 25 30 30 35";
      eyebrowLeft = "M 15 18 Q 20 22 25 18";
      eyebrowRight = "M 35 18 Q 30 22 35 18";
      break;
    case "surprised":
      mouthPath = "M 22 30 A 3 3 0 1 1 28 30";
      eyebrowLeft = "M 15 12 Q 20 10 25 12";
      eyebrowRight = "M 35 12 Q 30 10 35 12";
      break;
    case "concerned":
      mouthPath = "M 20 32 Q 25 34 30 32";
      eyebrowLeft = "M 15 16 Q 20 20 25 16";
      eyebrowRight = "M 35 16 Q 30 20 35 16";
      break;
    case "neutral":
    default:
      mouthPath = "M 20 32 Q 25 32 30 32";
      eyebrowLeft = "M 15 16 Q 20 16 25 16";
      eyebrowRight = "M 35 16 Q 30 16 35 16";
      break;
  }

  let bodyTransform = "";
  switch (pose) {
    case "walking":
      bodyTransform = "translate(0, 2)";
      break;
    case "gesturing":
      bodyTransform = "translate(0, -2)";
      break;
    case "standing":
    default:
      bodyTransform = "";
      break;
  }

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `scale(${scale}) ${bodyTransform}`,
        width: 100,
        height: 150,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <svg width="100" height="150" viewBox="0 0 100 150">
        <circle cx="50" cy="40" r="25" fill={primaryColor} stroke={secondaryColor} strokeWidth="2" />
        <circle cx="40" cy="35" r="4" fill="#000000" />
        <circle cx="60" cy="35" r="4" fill="#000000" />
        <path d={eyebrowLeft} stroke={secondaryColor} strokeWidth="2" fill="none" />
        <path d={eyebrowRight} stroke={secondaryColor} strokeWidth="2" fill="none" />
        <path d={mouthPath} stroke={secondaryColor} strokeWidth="3" fill="none" />
        <rect x="35" y="70" width="30" height="50" fill={secondaryColor} stroke={primaryColor} strokeWidth="2" />
        <line x1="35" y1="80" x2="20" y2="95" stroke={secondaryColor} strokeWidth="4" />
        <line x1="65" y1="80" x2="80" y2="95" stroke={secondaryColor} strokeWidth="4" />
      </svg>
      <div style={{ marginTop: 8, fontSize: 12, color: secondaryColor, textAlign: "center" }}>
        {expression}
      </div>
    </div>
  );
}

function TextOverlay(props: {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  opacity: number;
}) {
  const { text, x, y, fontSize, color, opacity } = props;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        fontSize,
        color,
        opacity,
        fontFamily: "system-ui, -apple-system, sans-serif",
        fontWeight: "bold",
        textAlign: "center",
        maxWidth: `${DEFAULT_WIDTH - 100}`,
        pointerEvents: "none",
      }}
    >
      {text}
    </div>
  );
}

const SceneComponent = (props: {
  scene: StoryboardScene;
  sceneProgress: number;
  fps: number;
  palette: string[];
  allScenes: StoryboardScene[];
  sceneIndex: number;
}) => {
  const { scene, sceneProgress, fps, palette, allScenes, sceneIndex } = props;
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const startFrame = getSceneStartFrame(allScenes, sceneIndex, fps);
  const sceneEndFrame = startFrame + getSceneDurationFrames(scene, fps);

  const fadeInFrames = Math.floor(fps * 0.3);
  const fadeOutFrames = Math.floor(fps * 0.3);
  let opacity = 1;
  if (frame - startFrame < fadeInFrames) {
    opacity = (frame - startFrame) / fadeInFrames;
  }
  if (sceneEndFrame - frame < fadeOutFrames) {
    opacity = (sceneEndFrame - frame) / fadeOutFrames;
  }

  const bgColor = scene.visual_description?.includes("dark")
    ? "#0a0a1a"
    : scene.visual_description?.includes("bright")
    ? "#ffffff"
    : "#16213e";

  const textColor = bgColor === "#ffffff" ? "#000000" : "#e94560";

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: width,
        height: height,
        background: bgColor,
        zIndex: 0,
        opacity,
        transition: "opacity 0.3s ease",
      }}
    >
      {scene.character_refs && scene.character_refs.length > 0 && (
        <div
          style={{
            position: "absolute",
            bottom: 100,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 10,
            opacity,
          }}
        >
          {scene.character_refs.map((charRef, idx) => {
            const expression =
              scene.character_expressions?.[String(charRef)] ?? "neutral";
            const pose = scene.character_poses?.[String(charRef)] ?? "standing";
            return (
              <CharacterRig
                key={charRef}
                expression={expression}
                pose={pose}
                x={50 + idx * 40}
                y={0}
                scale={0.8}
                palette={palette}
              />
            );
          })}
        </div>
      )}

      {scene.on_screen_text && (
        <TextOverlay
          text={scene.on_screen_text}
          x={width / 2 - 200}
          y={height / 2 - 50}
          fontSize={32}
          color={textColor}
          opacity={opacity}
        />
      )}

      {scene.narration && (
        <TextOverlay
          text={scene.narration}
          x={width / 2 - 300}
          y={height - 150}
          fontSize={24}
          color={textColor}
          opacity={opacity * 0.9}
        />
      )}

      <TextOverlay
        text={scene.title}
        x={50}
        y={50}
        fontSize={28}
        color={textColor}
        opacity={opacity}
      />
    </div>
  );
};

export const StoryboardComposition = (): JSX.Element => {
  const fps = DEFAULT_FPS;
  const totalFrames = calculateTotalFrames(scenes, fps);

  return (
    <Composition
      id="StoryboardComposition"
      component={SceneSequence}
      durationInFrames={totalFrames}
      fps={fps}
      width={DEFAULT_WIDTH}
      height={DEFAULT_HEIGHT}
      backgroundColor="#1a1a2e"
    >
      <SceneSequence
        scenes={scenes}
        fps={fps}
        palette={["#FF5733", "#333333"]}
      />
    </Composition>
  );
};

const SceneSequence = (props: {
  fps: number;
  palette: string[];
}) => {
  const { fps, palette } = props;
  const frame = useCurrentFrame();

  return (
    <div style={{ position: "relative", width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT }}>
      {scenes.map((scene, index) => {
        const startFrame = getSceneStartFrame(scenes, index, fps);
        const sceneFrames = getSceneDurationFrames(scene, fps);
        const sceneEnd = startFrame + sceneFrames;
        const active = frame >= startFrame && frame < sceneEnd;

        if (!active) return null;

        const sceneProgress = (frame - startFrame) / Math.max(sceneFrames - 1, 1);

        return (
          <SceneComponent
            key={scene.scene_id}
            scene={scene}
            sceneProgress={sceneProgress}
            fps={fps}
            palette={palette}
            allScenes={scenes}
            sceneIndex={index}
          />
        );
      })}
    </div>
  );
};

registerRoot(StoryboardComposition);