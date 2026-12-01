import { forwardRef, useImperativeHandle, useRef } from 'react';

export interface ProjectedCallout {
  id: string;
  label: string;
  detail: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface ExplodedCalloutsHandle {
  update: (
    points: ProjectedCallout[],
    progress: number,
    viewportW: number,
    viewportH: number
  ) => void;
}

interface ExplodedCalloutsProps {
  ids: Array<{ id: string; label: string; detail: string }>;
  isLightStudio?: boolean;
}

/**
 * High-FPS imperative SVG leader-line + HTML callout overlay for Exploded View.
 * Updates DOM transforms & SVG polyline coordinates directly per animation frame
 * with zero React re-renders.
 */
export const ExplodedCallouts = forwardRef<ExplodedCalloutsHandle, ExplodedCalloutsProps>(
  function ExplodedCallouts({ ids, isLightStudio = false }, ref) {
    const rootRef = useRef<HTMLDivElement | null>(null);
    const dotRefs = useRef<Array<SVGCircleElement | null>>([]);
    const ringRefs = useRef<Array<SVGCircleElement | null>>([]);
    const lineRefs = useRef<Array<SVGPolylineElement | null>>([]);
    const labelRefs = useRef<Array<HTMLDivElement | null>>([]);

    useImperativeHandle(ref, () => ({
      update(points, progress, vw, vh) {
        const root = rootRef.current;
        if (!root) return;

        // Smooth fade-in once parts begin separating (> 30% exploded)
        const alpha = Math.max(0, Math.min(1, (progress - 0.28) / 0.45));
        if (alpha <= 0.005 || vw < 680) {
          root.style.opacity = '0';
          return;
        }
        root.style.opacity = alpha.toFixed(3);

        const cx = vw * 0.5;
        const cy = vh * 0.48;
        const safeTop = 92;
        const safeBottom = vh - 196;
        const safeLeft = 24;
        const safeRight = vw - 24;

        // Track placed label Y coordinates on left & right rails to prevent vertical overlaps
        const leftPlaced: number[] = [];
        const rightPlaced: number[] = [];
        const minRowGap = 46;

        const resolveY = (desiredY: number, bucket: number[]) => {
          let y = Math.max(safeTop, Math.min(safeBottom, desiredY));
          for (let attempt = 0; attempt < 6; attempt++) {
            let collided = false;
            for (const other of bucket) {
              if (Math.abs(y - other) < minRowGap) {
                y = y >= other ? other + minRowGap : other - minRowGap;
                y = Math.max(safeTop, Math.min(safeBottom, y));
                collided = true;
              }
            }
            if (!collided) break;
          }
          bucket.push(y);
          return y;
        };

        for (let i = 0; i < points.length; i++) {
          const p = points[i];
          const dot = dotRefs.current[i];
          const ring = ringRefs.current[i];
          const line = lineRefs.current[i];
          const label = labelRefs.current[i];
          if (!dot || !ring || !line || !label) continue;

          if (!p.visible) {
            dot.style.display = 'none';
            ring.style.display = 'none';
            line.style.display = 'none';
            label.style.display = 'none';
            continue;
          }

          dot.style.display = '';
          ring.style.display = '';
          line.style.display = '';
          label.style.display = '';

          const dx = p.x - cx;
          const dy = p.y - cy;
          const isRight = dx >= 0;

          // Compute clean architectural leader elbow pushing outward from car center
          const pushX = isRight ? Math.max(58, Math.min(130, 82 + Math.abs(dx) * 0.14)) : -Math.max(58, Math.min(130, 82 + Math.abs(dx) * 0.14));
          const elbowX = Math.max(safeLeft + 168, Math.min(safeRight - 168, p.x + pushX));
          const desiredY = p.y + (dy >= 0 ? 22 : -22);
          const labelY = resolveY(desiredY, isRight ? rightPlaced : leftPlaced);
          const tailX = isRight ? Math.min(safeRight - 160, elbowX + 26) : Math.max(safeLeft + 160, elbowX - 26);

          dot.setAttribute('cx', p.x.toFixed(1));
          dot.setAttribute('cy', p.y.toFixed(1));
          ring.setAttribute('cx', p.x.toFixed(1));
          ring.setAttribute('cy', p.y.toFixed(1));
          line.setAttribute(
            'points',
            `${p.x.toFixed(1)},${p.y.toFixed(1)} ${elbowX.toFixed(1)},${labelY.toFixed(1)} ${tailX.toFixed(1)},${labelY.toFixed(1)}`
          );

          label.dataset.align = isRight ? 'right' : 'left';
          label.style.transform = `translate3d(${tailX.toFixed(1)}px, ${labelY.toFixed(1)}px, 0)`;
        }
      },
    }));

    return (
      <div
        ref={rootRef}
        className={`exploded-callouts ${isLightStudio ? 'is-light-studio' : ''}`}
        aria-hidden="true"
        style={{ opacity: 0 }}
      >
        <svg className="exploded-svg" width="100%" height="100%">
          {ids.map((item, i) => (
            <g key={item.id}>
              <polyline
                ref={(el) => {
                  lineRefs.current[i] = el;
                }}
                className="callout-leader-line"
                fill="none"
              />
              <circle
                ref={(el) => {
                  ringRefs.current[i] = el;
                }}
                r={5.5}
                className="callout-anchor-ring"
              />
              <circle
                ref={(el) => {
                  dotRefs.current[i] = el;
                }}
                r={2.5}
                className="callout-anchor-dot"
              />
            </g>
          ))}
        </svg>

        {ids.map((item, i) => (
          <div
            key={item.id}
            ref={(el) => {
              labelRefs.current[i] = el;
            }}
            className="callout-card"
            data-align="right"
          >
            <span className="callout-title">{item.label}</span>
            <span className="callout-detail">{item.detail}</span>
          </div>
        ))}
      </div>
    );
  }
);
