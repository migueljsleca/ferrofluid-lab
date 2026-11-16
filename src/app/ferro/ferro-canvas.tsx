import * as React from "react";

import {
  useToolcraftEvaluatedValues,
  useToolcraftMediaPresentationUrls,
  useToolcraftModelOrbitInteraction,
  useToolcraftPipeline,
  useToolcraftProductSceneFrame,
  useToolcraftSelector,
  useToolcraftViewportInteractionActive,
} from "@/toolcraft/runtime/react";

import {
  FerroMicInput,
  FerroTrackPlayer,
  getReadyFerroAudioBuffer,
  getReadyFerroEnvelope,
  loadFerroEnvelope,
  resolveFerroAudioLevels,
  setFerroLastLiveLevels,
  type FerroAudioLevels,
} from "./ferro-audio";
import styles from "./ferro-canvas.module.css";
import { describeFerroSubject, getFerroAudioAsset, getFerroSubjectAsset } from "./ferro-media";
import {
  FERRO_QUALITY,
  FERRO_TARGETS,
  readFerroParams,
  type FerroParams,
} from "./ferro-params";
import { ferroPreviewRenderPass, ferroPreviewScenePass } from "./ferro-pipeline";
import { getFerroViewWindow, type FerroViewWindow } from "./ferro-bounds";
import { getFerroSceneRect } from "./ferro-frame";
import { FerroScene, type FerroSubjectImage } from "./ferro-scene";
import { getFerroSubjectLoadKey, getReadyFerroSubject, loadFerroSubject } from "./ferro-subject";
import { getFerroLoopClock, type FerroLoopClock } from "./ferro-timeline";

export function getFerroPreviewBacking(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
  pixelScale: number,
): Readonly<{ height: number; width: number }> {
  const width = Math.max(1, Math.round(cssWidth * devicePixelRatio * pixelScale));
  const height = Math.max(1, Math.round(cssHeight * devicePixelRatio * pixelScale));
  return { height, width };
}

let nextCanvasId = 0;

type RenderState = {
  audio: FerroAudioLevels;
  backing: { height: number; width: number };
  clock: FerroLoopClock;
  params: FerroParams;
  subject: FerroSubjectImage | null;
  view: FerroViewWindow | null;
};

function FerroCanvasSurface({
  cssHeight,
  cssWidth,
  view,
}: Readonly<{ cssHeight: number; cssWidth: number; view: FerroViewWindow | null }>): React.JSX.Element {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const sceneRef = React.useRef<FerroScene | null>(null);
  const mountCountRef = React.useRef(0);
  const [sceneReady, setSceneReady] = React.useState(false);
  const [frameCount, setFrameCount] = React.useState(0);
  const [canvasId] = React.useState(() => `ferro-preview-${(nextCanvasId += 1)}`);
  const pipeline = useToolcraftPipeline();
  const values = useToolcraftEvaluatedValues();
  const params = React.useMemo(() => readFerroParams(values), [values]);
  const currentTime = useToolcraftSelector((state) => state.timeline.currentTimeSeconds);
  const duration = useToolcraftSelector((state) => state.timeline.durationSeconds);
  const isPlaying = useToolcraftSelector((state) => state.timeline.isPlaying);
  const mediaAssets = useToolcraftSelector((state) => state.mediaAssets);
  const viewportActive = useToolcraftViewportInteractionActive();
  const mediaUrls = useToolcraftMediaPresentationUrls(mediaAssets);
  const audioAsset = React.useMemo(() => getFerroAudioAsset(mediaAssets), [mediaAssets]);
  const audioUrl = audioAsset ? mediaUrls.get(audioAsset.id) ?? null : null;
  const [envelopeKey, setEnvelopeKey] = React.useState<string | null>(null);
  const subjectAsset = React.useMemo(() => getFerroSubjectAsset(mediaAssets), [mediaAssets]);
  const subjectUrl = subjectAsset ? mediaUrls.get(subjectAsset.id) ?? null : null;
  const [subjectKey, setSubjectKey] = React.useState<string | null>(null);
  const micRef = React.useRef<FerroMicInput | null>(null);
  const [micActive, setMicActive] = React.useState(false);
  const playerRef = React.useRef<FerroTrackPlayer | null>(null);
  const devicePixelRatio = Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);
  const quality = FERRO_QUALITY[params.quality];
  const backing = getFerroPreviewBacking(cssWidth, cssHeight, devicePixelRatio, quality.pixelScale);
  const clock = getFerroLoopClock(currentTime, duration);

  // Retained preview scene, owned by the renderer pipeline.
  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !pipeline) return undefined;
    let cancelled = false;
    mountCountRef.current += 1;
    const resourceKey = `${canvasId}:${mountCountRef.current}`;
    void pipeline
      .runPass(ferroPreviewScenePass, { "renderer.preview-scene": resourceKey }, (context) =>
        context.getOrCreateResource(
          [resourceKey],
          () => new FerroScene({ antialias: false, canvas, preserveDrawingBuffer: true }),
          (owned) => owned.dispose(),
        ),
      )
      .then((scene) => {
        if (cancelled) return;
        sceneRef.current = scene;
        setSceneReady(true);
      })
      .catch((error: unknown) => globalThis.reportError(error));
    return () => {
      cancelled = true;
      sceneRef.current = null;
      setSceneReady(false);
      void pipeline.invalidatePass(ferroPreviewScenePass).cleanup.catch(() => undefined);
    };
  }, [canvasId, pipeline]);

  // Decode + analyse the uploaded track once per runtime resource.
  React.useEffect(() => {
    if (!audioAsset || !audioUrl) return undefined;
    let cancelled = false;
    const key = audioAsset.resourceRef;
    if (getReadyFerroEnvelope(key)) {
      setEnvelopeKey(key);
      return undefined;
    }
    void loadFerroEnvelope(key, () => fetch(audioUrl).then((response) => response.arrayBuffer()))
      .then(() => {
        if (!cancelled) setEnvelopeKey(key);
      })
      .catch((error: unknown) => globalThis.reportError(error));
    return () => {
      cancelled = true;
    };
  }, [audioAsset, audioUrl]);

  // Decode the Wrap subject once per resource + transform (shared with export).
  React.useEffect(() => {
    if (!subjectAsset || !subjectUrl) {
      setSubjectKey(null);
      return undefined;
    }
    let cancelled = false;
    void loadFerroSubject(subjectAsset, subjectUrl, () => fetch(subjectUrl).then((response) => response.blob()))
      .then((image) => {
        if (!cancelled) setSubjectKey(image.key);
      })
      .catch((error: unknown) => globalThis.reportError(error));
    return () => {
      cancelled = true;
    };
  }, [subjectAsset, subjectUrl]);
  const subject =
    subjectAsset && subjectUrl && subjectKey === getFerroSubjectLoadKey(subjectAsset, subjectUrl)
      ? getReadyFerroSubject(subjectAsset)
      : null;

  // Audible track, locked to the timeline clock (Web Audio, released on stop).
  const trackKey = audioAsset && envelopeKey === audioAsset.resourceRef ? envelopeKey : null;
  const fileAudible = params.audioEnabled && params.audioSource === "file" && trackKey !== null;
  React.useEffect(() => {
    if (!fileAudible) return undefined;
    const player = new FerroTrackPlayer();
    playerRef.current = player;
    return () => {
      player.dispose();
      playerRef.current = null;
    };
  }, [fileAudible]);
  React.useEffect(() => {
    const buffer = getReadyFerroAudioBuffer(trackKey);
    if (!playerRef.current || !buffer) return;
    playerRef.current.sync(buffer, clock.timeSeconds, isPlaying);
  }, [clock.timeSeconds, fileAudible, isPlaying, trackKey]);

  // Live microphone input (preview only).
  const wantsMic = params.audioEnabled && params.audioSource === "mic";
  React.useEffect(() => {
    if (!wantsMic) return undefined;
    const mic = new FerroMicInput();
    micRef.current = mic;
    let cancelled = false;
    void mic
      .start()
      .then(() => {
        if (!cancelled) setMicActive(true);
      })
      .catch((error: unknown) => globalThis.reportError(error));
    return () => {
      cancelled = true;
      mic.stop();
      micRef.current = null;
      setMicActive(false);
    };
  }, [wantsMic]);

  const renderStateRef = React.useRef<RenderState | null>(null);
  const envelope = getReadyFerroEnvelope(trackKey);
  const renderState: RenderState = {
    audio: resolveFerroAudioLevels({
      durationSeconds: clock.durationSeconds,
      envelope,
      live: null,
      params,
      progress: clock.progress,
      timeSeconds: clock.timeSeconds,
    }),
    backing,
    clock,
    params,
    subject,
    view,
  };
  renderStateRef.current = renderState;

  const frameRequest = React.useRef(0);
  const renderNow = React.useCallback(() => {
    frameRequest.current = 0;
    const scene = sceneRef.current;
    const state = renderStateRef.current;
    if (!scene || !state || !pipeline) return;
    let audio = state.audio;
    if (micRef.current && state.params.audioEnabled && state.params.audioSource === "mic") {
      const live = micRef.current.read(state.params.smoothing);
      setFerroLastLiveLevels(live);
      audio = resolveFerroAudioLevels({
        durationSeconds: state.clock.durationSeconds,
        envelope: null,
        live,
        params: state.params,
        progress: state.clock.progress,
        timeSeconds: state.clock.timeSeconds,
      });
    }
    void pipeline
      .runPass(ferroPreviewRenderPass, undefined, () => {
        const detail = FERRO_QUALITY[state.params.quality];
        scene.setMeshDetail(detail.blobSegments, detail.poolSegments);
        scene.setSubject(state.subject);
        scene.update(state.params, { audio, progress: state.clock.progress });
        scene.render(state.backing.width, state.backing.height, state.view);
      })
      .then(() => setFrameCount((count) => count + 1))
      .catch((error: unknown) => globalThis.reportError(error));
  }, [pipeline]);

  const requestRender = React.useCallback(() => {
    if (frameRequest.current !== 0) return;
    frameRequest.current = window.requestAnimationFrame(renderNow);
  }, [renderNow]);

  React.useEffect(
    () => () => {
      window.cancelAnimationFrame(frameRequest.current);
      frameRequest.current = 0;
    },
    [],
  );

  // Render only when an input changed; coalesce while the viewport moves.
  const audioSignature = `${renderState.audio.bass}|${renderState.audio.mids}|${renderState.audio.level}`;
  React.useEffect(() => {
    if (!sceneReady || viewportActive) return;
    requestRender();
  }, [
    audioSignature,
    backing.height,
    backing.width,
    clock.progress,
    params,
    requestRender,
    sceneReady,
    subject,
    view,
    viewportActive,
  ]);

  // The microphone is the only autonomous input: keep drawing while it is live.
  React.useEffect(() => {
    if (!micActive || !sceneReady) return undefined;
    let handle = 0;
    const loop = () => {
      if (!viewportActive) renderNow();
      handle = window.requestAnimationFrame(loop);
    };
    handle = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(handle);
  }, [micActive, renderNow, sceneReady, viewportActive]);

  const hitTest = React.useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    const scene = sceneRef.current;
    const state = renderStateRef.current;
    if (!canvas || !scene || !state) return false;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = -(((clientY - rect.top) / rect.height) * 2 - 1);
    return scene.hitTest(x, y, state.params);
  }, []);
  const orbit = useToolcraftModelOrbitInteraction<HTMLCanvasElement>({
    hitTest,
    historyLabel: "Orbit ferrofluid",
    target: FERRO_TARGETS.pose,
  });

  return (
    <canvas
      {...orbit}
      className={styles.canvas}
      data-canvas-model-layer=""
      data-ferro-audio={params.audioEnabled ? params.audioSource : "off"}
      data-ferro-backing={`${backing.width}x${backing.height}`}
      data-ferro-canvas=""
      data-ferro-frame-count={frameCount}
      data-ferro-host=""
      data-ferro-mode={params.mode}
      data-ferro-playing={String(isPlaying)}
      data-ferro-pose={JSON.stringify(params.pose)}
      data-ferro-presentation={canvasId}
      data-ferro-progress={clock.progress.toFixed(4)}
      data-ferro-subject={subject ? describeFerroSubject(subjectAsset) : "none"}
      data-ferro-layer={params.mode === "wrap" ? params.wrapLayer : "all"}
      data-ferro-track={trackKey && audioAsset ? `${audioAsset.fileName}:analysed` : "none"}
      data-ferro-viewport-active={String(viewportActive)}
      data-timeline-progress={clock.progress.toFixed(4)}
      data-toolcraft-model-orbit-surface="true"
      data-toolcraft-canvas-handle=""
      data-toolcraft-product-output=""
      ref={canvasRef}
    />
  );
}

export function FerroCanvas(): React.JSX.Element | null {
  const frame = useToolcraftProductSceneFrame();
  const size = useToolcraftSelector((state) => state.canvas.size);
  const rect = frame.kind === "ready" ? frame.rect : null;
  // The product rect may be a tight crop of the full camera frame; render that
  // window of the full frame so the object keeps its place and scale.
  const view = React.useMemo(() => {
    if (!rect) return null;
    const full = getFerroSceneRect(size.width, size.height);
    const same = rect.x === full.x && rect.y === full.y && rect.width === full.width && rect.height === full.height;
    return same ? null : getFerroViewWindow(full, rect);
  }, [rect, size.height, size.width]);
  if (!rect) return null;
  return <FerroCanvasSurface cssHeight={rect.height} cssWidth={rect.width} view={view} />;
}
