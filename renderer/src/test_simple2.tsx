import {
  Composition,
  registerRoot,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = 30;

const scenes = [
  {
    scene_id: 1,
    order: 1,
    title: "Test Scene 1",
    narrative_purpose: "test",
    start_time_seconds: 0,
    duration_seconds: 5,
    narration: "Test narration",
    dialogue: "",
    character_refs: [],
    character_expressions: {},
    character_poses: {},
    background_ref: null,
    prop_refs: [],
    shot_type: "wide",
    framing: "full",
    camera_movement: "static",
    on_screen_text: "Scene 1",
    entry_transition: "fade_in",
    exit_transition: "fade_out",
    audio_cue: "none",
    visual_description: "Test visual",
    production_notes: "",
  },
  {
    scene_id: 2,
    order: 2,
    title: "Test Scene 2",
    narrative_purpose: "resolution",
    start_time_seconds: 5,
    duration_seconds: 5,
    narration: "Test narration 2",
    dialogue: "",
    character_refs: [],
    character_expressions: {},
    character_poses: {},
    background_ref: null,
    prop_refs: [],
    shot_type: "wide",
    framing: "full",
    camera_movement: "static",
    on_screen_text: "Scene 2",
    entry_transition: "fade_in",
    exit_transition: "fade_out",
    audio_cue: "none",
    visual_description: "Test visual 2",
    production_notes: "",
  },
];

const SimpleScene = (props: { scene: any }) => {
  const { scene } = props;
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: width,
        height: height,
        background: "#16213e",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#e94560",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <div style={{ fontSize: 64, fontWeight: "bold" }}>
        {scene.title}
      </div>
      <div style={{ fontSize: 24, marginTop: 16 }}>
        {scene.narration}
      </div>
    </div>
  );
};

const SceneSequence = (props: { scenes: any[] }) => {
  const { scenes } = props;
  const frame = useCurrentFrame();

  return (
    <div style={{ position: "relative", width: WIDTH, height: HEIGHT }}>
      {scenes.map((scene, index) => {
        const startFrame = Math.round(scene.duration * index);
        const sceneFrames = Math.round(scene.duration * FPS);
        const sceneEnd = startFrame + sceneFrames;
        const active = frame >= startFrame && frame < sceneEnd;

        if (!active) return null;

        const sceneProgress = (frame - startFrame) / Math.max(sceneFrames - 1, 1);

        return (
          <SimpleScene
            key={scene.id}
            scene={scene}
            sceneProgress={sceneProgress}
            fps={FPS}
          />
        );
      })}
    </div>
  );
};

export const SimpleComposition = (): JSX.Element => {
  return (
    <Composition
      id="SimpleComposition"
      component={SceneSequence}
      durationInFrames={Math.round(10 * FPS)}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      backgroundColor="#1a1a2e"
    >
      <SceneSequence scenes={scenes} fps={FPS} />
    </Composition>
  );
};

registerRoot(SimpleComposition);