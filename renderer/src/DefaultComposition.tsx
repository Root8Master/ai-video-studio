import {
  Composition,
  interpolate,
  useCurrentFrame,
} from "remotion";

const WIDTH = 1080;
const HEIGHT = 1920;
const DURATION_SECONDS = 10;
const FPS = 30;

export const DefaultComposition = (): JSX.Element => {
  return (
    <Composition
      id="DefaultComposition"
      component={Scene}
      durationInFrames={DURATION_SECONDS * FPS}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      backgroundColor="#1a1a2e"
    />
  );
};

const Scene = (): JSX.Element => {
  const frame = useCurrentFrame();
  const seconds = frame / FPS;
  const progress = interpolate(frame, [0, DURATION_SECONDS * FPS], [0, 1]);

  return (
    <div
      style={{
        width: WIDTH,
        height: HEIGHT,
        background: "#16213e",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        color: "#e94560",
        fontFamily: "system-ui, -apple-system, sans-serif",
        opacity: progress,
      }}
    >
      <div style={{ fontSize: 64, fontWeight: "bold" }}>
        AI Video Studio
      </div>
      <div style={{ fontSize: 24, marginTop: 16 }}>
        {seconds.toFixed(1)}s / {DURATION_SECONDS}s
      </div>
    </div>
  );
};
