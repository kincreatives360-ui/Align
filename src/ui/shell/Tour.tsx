import { useState, useEffect, useRef } from 'react';
import { useUi } from '../../state/uiStore';
import { useModal } from '../../state/modalStore';

type Rail = 'motion' | 'media' | 'text' | 'project';

interface TourStep {
  sel?: string;
  rail?: Rail;
  title: string;
  text: string;
  last?: boolean;
}

const STEPS: TourStep[] = [
  { title: 'Welcome to AlignCanvas', text: 'Turn your images and videos into 3D motion in a few clicks. This quick tour shows you around; it takes about 30 seconds.' },
  { sel: '#left', rail: 'motion', title: 'Pick a template', text: 'Templates are grouped by style. Click any one to see it play on the canvas straight away.' },
  { sel: '#rail [data-k="media"]', title: 'Add your media', text: 'Upload images or videos, or pick from the AlignCanvas library. You can also drop files anywhere on the page.' },
  { sel: '#view', title: 'Live preview', text: 'This is your composition, rendered in real time. Press Space to play or pause.' },
  { sel: '#timeline', title: 'Timeline', text: 'Scrub through the loop. Every template loops seamlessly, so exports repeat without a jump.' },
  { sel: '#right', title: 'Style it', text: 'One-click looks, backgrounds, liquid glass, blur and more. Changes show instantly.' },
  { sel: '#left .bigtab:nth-child(2)', rail: 'motion', title: 'Fine-tune the motion', text: 'Under Controls: speed, card count, spacing, bend, camera angle and each template’s own settings.' },
  { sel: '#rail [data-k="project"]', title: 'Save your projects', text: 'Save your work as a project and come back to it any time. Projects stay in this browser.' },
  { sel: '#exportTop', title: 'Export', text: 'When it looks right, export an MP4, GIF, image or PNG sequence.', last: true },
];

const TOUR_KEY = 'ac-tour';
const SEEN_KEY = 'ac-seen';

export function tourSeen(): boolean {
  try { return !!localStorage.getItem(TOUR_KEY); } catch { return true; }
}

export function Tour() {
  const modal = useModal(s => s.modal);
  const setRail = useUi(s => s.setRail);
  const [stepIndex, setStepIndex] = useState(0);
  const holeRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const forwardBtnRef = useRef<HTMLButtonElement>(null);

  const open = modal === 'tour';
  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;
  const isFirst = stepIndex === 0;

  // Auto-launch once on first visit, matching the reference.
  useEffect(() => {
    let seen = true;
    try { seen = !!localStorage.getItem(SEEN_KEY); } catch { seen = true; }
    if (seen || tourSeen()) return;
    const timer = window.setTimeout(() => {
      if (useModal.getState().modal === null) {
        useModal.getState().open('tour');
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, []);

  const done = () => {
    try { localStorage.setItem(TOUR_KEY, '1'); localStorage.setItem(SEEN_KEY, '1'); } catch {}
    useModal.getState().close();
    setStepIndex(0);
  };

  const go = (d: number) => {
    setStepIndex(i => Math.max(0, Math.min(STEPS.length - 1, i + d)));
  };

  function place() {
    const s = STEPS[stepIndex];
    const el = s.sel ? document.querySelector(s.sel) : null;
    const W = innerWidth, H = innerHeight, cw = Math.min(320, W - 24);
    const card = cardRef.current;
    const hole = holeRef.current;
    if (!card || !hole) return;
    card.style.width = cw + 'px';
    if (!el) {
      hole.className = 'tour-hole none';
      card.style.left = (W - cw) / 2 + 'px';
      card.style.top = Math.max(12, (H - card.offsetHeight) / 2) + 'px';
      return;
    }
    const r = el.getBoundingClientRect(), pad = 6, ch = card.offsetHeight;
    hole.className = 'tour-hole';
    Object.assign(hole.style, {
      left: r.left - pad + 'px',
      top: r.top - pad + 'px',
      width: r.width + pad * 2 + 'px',
      height: r.height + pad * 2 + 'px',
    });
    const room = { right: W - r.right, left: r.left, bottom: H - r.bottom, top: r.top }, gap = 16;
    const side = room.right >= cw + gap * 2 ? 'right' : room.left >= cw + gap * 2 ? 'left' : room.bottom >= ch + gap * 2 ? 'bottom' : 'top';
    let x: number, y: number;
    if (side === 'right' || side === 'left') {
      x = side === 'right' ? r.right + gap : r.left - gap - cw;
      y = r.top + Math.min(r.height, 220) / 2 - ch / 2;
    } else {
      x = r.left + r.width / 2 - cw / 2;
      y = side === 'bottom' ? r.bottom + gap : r.top - gap - ch;
    }
    card.style.left = Math.max(12, Math.min(W - cw - 12, x)) + 'px';
    card.style.top = Math.max(12, Math.min(H - ch - 12, y)) + 'px';
  }

  useEffect(() => {
    if (!open) return;
    const s = STEPS[stepIndex];
    if (s.rail) setRail(s.rail);

    const frame = requestAnimationFrame(() => {
      place();
      forwardBtnRef.current?.focus();
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); STEPS[stepIndex].last ? done() : go(1); }
      else if (e.key === 'Enter') {
        const active = document.activeElement;
        if (active && (active.tagName === 'BUTTON' || active.tagName === 'INPUT' || active.tagName === 'SELECT' || active.tagName === 'TEXTAREA' || active.getAttribute('role') === 'button')) {
          return;
        }
        e.preventDefault(); e.stopPropagation(); STEPS[stepIndex].last ? done() : go(1);
      }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); if (stepIndex > 1) go(-1); }
    };

    window.addEventListener('resize', place);
    window.addEventListener('keydown', onKey, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', place);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [stepIndex, open, setRail]);

  if (!open) return null;

  return (
    <div className="tour">
      <div ref={holeRef} className="tour-hole none" />
      <div ref={cardRef} className="tour-card" role="dialog" aria-live="polite">
        {isFirst
          ? <span className="badge">Quick tour</span>
          : <div className="tour-step">{stepIndex} of {STEPS.length - 1}</div>}
        <h4>{step.title}</h4>
        <p>{step.text}</p>
        <div className="tour-row">
          <div className="tour-dots">
            {STEPS.slice(1).map((_, k) => <span key={k} className={k + 1 === stepIndex ? 'on' : ''} />)}
          </div>
          <div className="tour-btns">
            {step.last ? null : (
              <button type="button" className="ib ghost" onClick={done}>
                {isFirst ? 'Not now' : 'Skip'}
              </button>
            )}
            {stepIndex > 1 && (
              <button type="button" className="ib" onClick={() => go(-1)}>
                Back
              </button>
            )}
            <button
              ref={forwardBtnRef}
              type="button"
              className="btn-primary"
              onClick={() => isLast ? done() : go(1)}
            >
              {isLast ? 'Start creating' : isFirst ? 'Show me around' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
