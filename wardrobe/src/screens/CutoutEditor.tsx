import { AnimatePresence, motion } from "framer-motion";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { CutoutBox } from "../data/types";
import {
  type BrushMode,
  composite,
  maskFromCutout,
  paintStroke,
  type Rect,
} from "../lib/brush";
import { cropCutout, decodeWork, segmentAlpha } from "../lib/process";
import { SegmentedControl } from "../ui/Controls";
import { Icon } from "../ui/Icon";
import { SheetButton } from "../ui/Sheet";

export interface TouchUpResult {
  cutout: Blob;
  cutoutBox: CutoutBox;
}

/** Brush diameters on screen, in CSS pixels, whatever the zoom */
const SIZES = [14, 30, 56] as const;
const MAX_ZOOM = 8;
const UNDO_LIMIT = 20;

interface Work {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  photo: Uint8ClampedArray;
}

type Pt = { x: number; y: number };

/**
 * Full-screen touch-up for a cutout: one finger paints (Erase or Restore),
 * two fingers zoom and pan. Restore brings back pixels from the original
 * photo, so a bad edge can be fixed either way. Redo Cutout runs the model
 * again (useful for pieces cut out with the older model).
 */
export function CutoutEditor({
  photo,
  cutout,
  cutoutBox,
  onCancel,
  onSave,
}: {
  photo: Blob;
  cutout: Blob | null;
  cutoutBox: CutoutBox | null | undefined;
  onCancel: () => void;
  onSave: (r: TouchUpResult) => void | Promise<void>;
}) {
  const [work, setWork] = useState<Work | null>(null);
  const [status, setStatus] = useState<string | null>("Opening photo…");
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<BrushMode>("erase");
  const [size, setSize] = useState<number>(1);
  const [undoCount, setUndoCount] = useState(0);
  const [view, setView] = useState({ s: 1, tx: 0, ty: 0 });
  const [cursor, setCursor] = useState<Pt | null>(null);
  const [saving, setSaving] = useState(false);
  const [baseWidth, setBaseWidth] = useState(0);

  const mask = useRef<Uint8ClampedArray | null>(null);
  const display = useRef<ImageData | null>(null);
  const undo = useRef<Uint8ClampedArray[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const workRef = useRef<Work | null>(null);
  const viewRef = useRef(view);
  useLayoutEffect(() => {
    viewRef.current = view;
  });

  const draw = useCallback((rect?: Rect) => {
    const c = canvasRef.current;
    const w = workRef.current;
    if (!c || !w || !mask.current || !display.current) return;
    const r = rect ?? { x: 0, y: 0, w: w.width, h: w.height };
    composite(display.current.data, w.photo, mask.current, w.width, r);
    c.getContext("2d")!.putImageData(display.current, 0, 0, r.x, r.y, r.w, r.h);
  }, []);

  const runModel = useCallback(async (w: Work) => {
    setStatus("Cutting out…");
    const alpha = await segmentAlpha(w.canvas);
    setStatus(null);
    if ("warning" in alpha) {
      setError(alpha.warning);
      return null;
    }
    return Uint8ClampedArray.from(alpha, (v) => v * 255);
  }, []);

  // Load the photo and the starting mask
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { work: canvas, ctx, width, height } = await decodeWork(photo);
      const w: Work = {
        canvas,
        width,
        height,
        photo: ctx.getImageData(0, 0, width, height).data,
      };
      let m: Uint8ClampedArray | null = null;
      if (cutout && cutoutBox) {
        const bmp = await createImageBitmap(cutout);
        const c = document.createElement("canvas");
        c.width = bmp.width;
        c.height = bmp.height;
        const cc = c.getContext("2d", { willReadFrequently: true })!;
        cc.drawImage(bmp, 0, 0);
        m = maskFromCutout(
          cc.getImageData(0, 0, c.width, c.height).data,
          c.width,
          c.height,
          cutoutBox,
          width,
          height,
        );
        bmp.close();
      } else {
        // Older pieces don't know where their cutout came from: cut them out again
        m = await runModel(w);
      }
      if (cancelled) return;
      workRef.current = w;
      mask.current = m ?? new Uint8ClampedArray(width * height).fill(255);
      display.current = new ImageData(width, height);
      setWork(w);
      setStatus(null);
    })().catch((err) => {
      console.error(err);
      if (!cancelled) setError("This photo couldn't be opened.");
    });
    return () => {
      cancelled = true;
    };
  }, [photo, cutout, cutoutBox, runModel]);

  const ready = !!work && baseWidth > 0;
  useEffect(() => {
    if (ready) draw();
  }, [ready, draw]);

  // The canvas fits the stage at zoom 1
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el || !work) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setBaseWidth(Math.min(r.width, (r.height * work.width) / work.height));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [work]);

  const baseHeight = work ? (baseWidth * work.height) / work.width : 0;

  const pushUndo = () => {
    undo.current.push(mask.current!.slice());
    if (undo.current.length > UNDO_LIMIT) undo.current.shift();
    setUndoCount(undo.current.length);
  };

  const doUndo = () => {
    const prev = undo.current.pop();
    if (!prev) return;
    mask.current = prev;
    setUndoCount(undo.current.length);
    draw();
  };

  const redoCutout = async () => {
    if (!work) return;
    setError(null);
    const m = await runModel(work);
    if (!m) return;
    pushUndo();
    mask.current = m;
    draw();
  };

  // ---- Gestures ----
  const pointers = useRef(new Map<number, Pt>());
  const stroke = useRef<{ last: Pt } | null>(null);
  const pinch = useRef<{ d0: number; mid0: Pt; view0: typeof view } | null>(
    null,
  );

  const local = (e: { clientX: number; clientY: number }): Pt => {
    const r = stageRef.current!.getBoundingClientRect();
    // The canvas is centred in the stage at zoom 1
    return {
      x: e.clientX - r.left - (r.width - baseWidth) / 2,
      y: e.clientY - r.top - (r.height - baseHeight) / 2,
    };
  };
  const toImage = (p: Pt): Pt => {
    const { s, tx, ty } = viewRef.current;
    const k = work!.width / baseWidth;
    return { x: ((p.x - tx) / s) * k, y: ((p.y - ty) / s) * k };
  };
  const radius = () =>
    (SIZES[size] / 2 / viewRef.current.s) * (work!.width / baseWidth);

  const pair = () => {
    const [a, b] = [...pointers.current.values()];
    return {
      d: Math.hypot(a.x - b.x, a.y - b.y),
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!work || status) return;
    try {
      stageRef.current!.setPointerCapture(e.pointerId);
    } catch {
      // not capturable (synthetic event)
    }
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 1) {
      pushUndo();
      stroke.current = { last: toImage(p) };
      const pt = stroke.current.last;
      draw(
        paintStroke(
          mask.current!,
          work.width,
          work.height,
          pt,
          pt,
          radius(),
          mode,
        ) ?? undefined,
      );
      setCursor(p);
    } else if (pointers.current.size === 2) {
      // A second finger: this is a zoom, not a stroke — take the stroke back
      if (stroke.current) {
        stroke.current = null;
        doUndo();
      }
      setCursor(null);
      const { d, mid } = pair();
      pinch.current = { d0: d, mid0: mid, view0: viewRef.current };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !work) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (stroke.current && pointers.current.size === 1) {
      const pt = toImage(p);
      const r = paintStroke(
        mask.current!,
        work.width,
        work.height,
        stroke.current.last,
        pt,
        radius(),
        mode,
      );
      stroke.current.last = pt;
      if (r) draw(r);
      setCursor(p);
    } else if (pinch.current && pointers.current.size === 2) {
      const { d, mid } = pair();
      const { d0, mid0, view0 } = pinch.current;
      const s = Math.min(MAX_ZOOM, Math.max(1, (view0.s * d) / d0));
      // Keep the point under the fingers' midpoint under it
      const px = (mid0.x - view0.tx) / view0.s;
      const py = (mid0.y - view0.ty) / view0.s;
      setView(
        clampView(
          { s, tx: mid.x - s * px, ty: mid.y - s * py },
          baseWidth,
          baseHeight,
        ),
      );
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      stroke.current = null;
      pinch.current = null;
      setCursor(null);
    } else if (pointers.current.size < 2) {
      pinch.current = null;
    }
  };

  // Trackpad / mouse wheel zoom around the pointer
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !work) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const p = {
        x: e.clientX - r.left - (r.width - baseWidth) / 2,
        y: e.clientY - r.top - (r.height - baseHeight) / 2,
      };
      const v = viewRef.current;
      const s = Math.min(
        MAX_ZOOM,
        Math.max(1, v.s * Math.exp(-e.deltaY * 0.002)),
      );
      const px = (p.x - v.tx) / v.s;
      const py = (p.y - v.ty) / v.s;
      setView(
        clampView(
          { s, tx: p.x - s * px, ty: p.y - s * py },
          baseWidth,
          baseHeight,
        ),
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [work, baseWidth, baseHeight]);

  const save = async () => {
    if (!work || !mask.current) return;
    setSaving(true);
    const cut = await cropCutout(work.canvas, mask.current, 255);
    if (!cut) {
      setSaving(false);
      setError("Nothing is left of the piece. Restore some of it, or undo.");
      return;
    }
    await onSave({ cutout: cut.cutout, cutoutBox: cut.cutoutBox });
  };

  return (
    <motion.div
      role="dialog"
      aria-modal
      aria-label="Touch Up Cutout"
      className="fixed inset-0 z-[60] flex flex-col bg-[var(--bg)] pt-[max(12px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="flex items-center justify-between px-4 pb-3">
        <SheetButton onClick={onCancel}>Cancel</SheetButton>
        <h2 className="text-[17px] font-semibold">Touch Up</h2>
        <SheetButton
          prominent
          onClick={save}
          disabled={!work || !!status || saving}
        >
          Done
        </SheetButton>
      </div>

      <div
        ref={stageRef}
        data-testid="touchup-stage"
        className="relative min-h-0 flex-1 touch-none overflow-hidden select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {work && baseWidth > 0 && (
          <div
            className="absolute"
            style={{
              left: `calc(50% - ${baseWidth / 2}px)`,
              top: `calc(50% - ${baseHeight / 2}px)`,
              width: baseWidth,
              height: baseHeight,
              transformOrigin: "0 0",
              transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`,
            }}
          >
            <canvas
              ref={canvasRef}
              width={work.width}
              height={work.height}
              className="h-full w-full"
            />
          </div>
        )}
        {cursor && (
          <div
            className="pointer-events-none absolute rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.4)]"
            style={{
              width: SIZES[size],
              height: SIZES[size],
              left: `calc(50% - ${baseWidth / 2}px + ${cursor.x - SIZES[size] / 2}px)`,
              top: `calc(50% - ${baseHeight / 2}px + ${cursor.y - SIZES[size] / 2}px)`,
            }}
          />
        )}
        <AnimatePresence>
          {status && (
            <motion.div
              className="absolute inset-0 flex items-center justify-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="glass flex items-center gap-2 rounded-full px-4 py-2.5 text-[15px] font-medium">
                <motion.span
                  animate={{ rotate: [0, 15, -15, 0] }}
                  transition={{ duration: 1.2, repeat: Infinity }}
                >
                  <Icon name="wand" size={18} />
                </motion.span>
                {status}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="px-4 pt-3">
        {error ? (
          <p role="alert" className="mb-2 text-center text-[14px] text-danger">
            {error}
          </p>
        ) : (
          <p className="mb-2 text-center text-[13px] text-label-2">
            {mode === "erase"
              ? "Paint over what shouldn’t be there."
              : "Paint over what went missing."}{" "}
            Pinch to zoom.
          </p>
        )}
        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { value: "erase", label: "Erase", icon: "eraser" },
            { value: "restore", label: "Restore", icon: "brush" },
          ]}
        />
        <div className="mt-3 flex items-center gap-2">
          <div
            className="flex flex-1 items-center gap-1 rounded-full bg-fill p-1"
            role="radiogroup"
            aria-label="Brush size"
          >
            {SIZES.map((d, i) => (
              <button
                key={d}
                role="radio"
                aria-checked={size === i}
                aria-label={["Small", "Medium", "Large"][i] + " brush"}
                onClick={() => setSize(i)}
                className={`press flex h-10 flex-1 items-center justify-center rounded-full ${size === i ? "bg-[var(--seg-thumb)] shadow-sm" : ""}`}
              >
                <span
                  className="rounded-full bg-label"
                  style={{ width: 6 + i * 6, height: 6 + i * 6 }}
                />
              </button>
            ))}
          </div>
          <button
            aria-label="Undo"
            onClick={doUndo}
            disabled={!undoCount}
            className="press flex h-12 w-12 items-center justify-center rounded-full bg-fill disabled:opacity-40"
          >
            <Icon name="undo" size={21} />
          </button>
          <button
            onClick={redoCutout}
            disabled={!work || !!status}
            className="press flex h-12 items-center gap-1.5 rounded-full bg-fill px-4 text-[15px] font-semibold disabled:opacity-40"
          >
            <Icon name="wand" size={19} /> Redo Cutout
          </button>
        </div>
      </div>
    </motion.div>
  );
}

/** Keep at least part of the image on screen */
function clampView(
  v: { s: number; tx: number; ty: number },
  w: number,
  h: number,
) {
  if (v.s <= 1) return { s: 1, tx: 0, ty: 0 };
  return {
    s: v.s,
    tx: Math.min(0, Math.max(w - w * v.s, v.tx)),
    ty: Math.min(0, Math.max(h - h * v.s, v.ty)),
  };
}
