/**
 * The atlas navigation layer's ONE vanilla script (design/02 §The overworld
 * map; design/03 §a11y §Map). Everything here is progressive enhancement
 * over real anchors and a real `<nav>`:
 *
 *   - journal-derived progress states, painted onto EVERY surface that
 *     carries the shared data hooks — map anchors (`[data-stop]` /
 *     `.map-anchor[data-kind="unit"]`), itinerary rows, unit-hub
 *     mini-routes — plus wax seals, gilt "you are here" pulse and solid
 *     route inking on the map itself;
 *   - roving tabindex along the expedition route (arrow keys between
 *     landmarks/stops, Home/End, Enter navigates natively);
 *   - hover/focus labels;
 *   - the marginalia popovers (native <dialog>: Escape + focus handled by
 *     the platform; the Curiosities buttons are the keyboard route, the
 *     engravings themselves become pointer hotspots).
 *
 * State comes ONLY from the journal store (ads:journal:v1) via its public
 * API and change events — no new store keys (design/03 §Stores).
 */
import { lessonCompletion, readJournal, subscribeJournal } from '../lib/journal';

const $$ = (sel: string, root: ParentNode = document): Element[] =>
  Array.from(root.querySelectorAll(sel));

/* ── Progress states ────────────────────────────────────────────────────── */

interface Stop {
  id: string;
  unit: string;
  sc: string[];
  qz: string | null;
  /** false = released-later lesson: folds into unit progress, never painted. */
  shipped: boolean;
  els: Element[];
}

/** Collect every element representing a published stop, keyed by code. */
function collectStops(): Stop[] {
  const byId = new Map<string, Stop>();
  for (const el of $$('[data-stop]')) {
    const id = el.getAttribute('data-stop');
    if (!id) continue;
    let stop = byId.get(id);
    if (!stop) {
      stop = {
        id,
        unit: el.getAttribute('data-unit') ?? id.slice(0, 1),
        sc: (el.getAttribute('data-sc') ?? '').split(' ').filter(Boolean),
        qz: el.getAttribute('data-qz') || null,
        shipped: !el.hasAttribute('data-unshipped'),
        els: [],
      };
      byId.set(id, stop);
    }
    stop.shipped = stop.shipped || !el.hasAttribute('data-unshipped');
    stop.els.push(el);
  }
  // Lesson codes sort lexically into route order (a1 … f1).
  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

const STATUS_TEXT: Record<string, string> = {
  complete: 'complete',
  current: 'up next',
  '': 'not yet visited',
};

/** data-state + the text equivalents (aria-label suffix / status span). */
function paint(el: Element, state: string): void {
  if (state) el.setAttribute('data-state', state);
  else el.removeAttribute('data-state');
  const base = el.getAttribute('data-base-label') ?? el.getAttribute('aria-label');
  if (base) {
    el.setAttribute('data-base-label', base);
    el.setAttribute('aria-label', `${base}, ${STATUS_TEXT[state]}`);
  }
  const status = el.querySelector('[data-status]');
  if (status) status.textContent = STATUS_TEXT[state];
}

/** Re-ink a route segment solid (stroke-dashoffset draw; CSS transitions). */
function ink(seg: Element, done: boolean): void {
  const path = seg as SVGPathElement;
  if (done && !path.classList.contains('inked')) {
    const len = path.getTotalLength();
    path.style.strokeDasharray = String(len);
    path.style.strokeDashoffset = String(len);
    requestAnimationFrame(() => {
      path.classList.add('inked');
      path.style.strokeDashoffset = '0';
    });
  } else if (!done && path.classList.contains('inked')) {
    path.classList.remove('inked');
    path.style.strokeDasharray = '';
    path.style.strokeDashoffset = '';
  }
}

function apply(): void {
  const journal = readJournal();
  document.documentElement.toggleAttribute(
    'data-reduce-flourish',
    journal.settings.reduceFlourish === true,
  );

  const stops = collectStops();
  const unitDone = new Map<string, boolean>();
  const doneById = new Map<string, boolean>();
  let currentUnit = '';
  let sawCurrent = false;
  for (const stop of stops) {
    const done =
      stop.shipped &&
      lessonCompletion(journal, stop.id, {
        scenarioIds: stop.sc,
        quizId: stop.qz,
      }).complete;
    doneById.set(stop.id, done);
    // Unshipped stops fold into unit progress (a unit must not seal while
    // lessons are unreleased) but are never painted or chosen as current.
    if (stop.shipped) {
      const state = done ? 'complete' : sawCurrent ? '' : 'current';
      if (!done && !sawCurrent) {
        sawCurrent = true;
        currentUnit = stop.unit;
      }
      for (const el of stop.els) paint(el, state);
    }
    unitDone.set(stop.unit, (unitDone.get(stop.unit) ?? true) && done);
  }

  // Seat union (roster): a position card may be claimed by more than one
  // lesson (B3 + C2 both seat the data manager). The card's own [data-stop]
  // painted it from the primary lesson above; promote it to 'complete' when
  // ANY claiming lesson is done, so the seat fills without double-seating —
  // and never demote a primary-complete seat.
  for (const card of $$('[data-stop-union]')) {
    const ids = (card.getAttribute('data-stop-union') ?? '').split(' ').filter(Boolean);
    if (card.getAttribute('data-state') !== 'complete' && ids.some((id) => doneById.get(id))) {
      paint(card, 'complete');
    }
  }

  // Units: map landmarks (seal + halo + trailing segment) and hub markers.
  for (const el of $$('.map-anchor[data-kind="unit"], [data-unit-progress]')) {
    const unit = el.getAttribute('data-unit-progress') ?? el.getAttribute('data-id') ?? '';
    const done = unitDone.get(unit) === true;
    paint(el, done ? 'complete' : unit === currentUnit ? 'current' : '');
  }
  for (const [unit, done] of unitDone) {
    const seg = document.querySelector(`.world-map [data-segment="${unit}"]`);
    if (seg) ink(seg, done);
  }

  // Milestone tickets punch from the same store (journal.milestones).
  for (const ticket of $$('[data-ticket]')) {
    const code = ticket.getAttribute('data-ticket') ?? '';
    ticket.toggleAttribute('data-punched', Boolean(journal.milestones[code]?.checkedAt));
  }
}

/* ── Roving tabindex along the route ────────────────────────────────────── */

function rove(frame: Element): void {
  const anchors = $$('.map-anchor[data-ri]', frame).sort(
    (a, b) => Number(a.getAttribute('data-ri')) - Number(b.getAttribute('data-ri')),
  ) as (SVGAElement | HTMLElement)[];
  if (anchors.length === 0) return;
  let cur = 0;
  // Once the user moves the roving seat (keyboard/focus), stop auto-seating it
  // from journal changes — never yank their tab stop out from under them.
  let userSeated = false;
  const setCur = (i: number, focus = false): void => {
    cur = (i + anchors.length) % anchors.length;
    anchors.forEach((a, k) => a.setAttribute('tabindex', k === cur ? '0' : '-1'));
    if (focus) anchors[cur]?.focus();
  };
  const currentIndex = (): number =>
    anchors.findIndex((a) => a.getAttribute('data-state') === 'current');
  // Start the route at "you are here" when the journal says so.
  setCur(Math.max(0, currentIndex()));

  // Re-seat on live journal change (e.g. a lesson completed in another tab):
  // apply() has already moved the 'current' state, so the roving tab stop must
  // follow it to the new landmark — but only while the user hasn't taken the
  // seat themselves, and never stealing focus.
  subscribeJournal(() => {
    if (userSeated) return;
    const i = currentIndex();
    if (i >= 0 && i !== cur) setCur(i);
  });

  frame.addEventListener('keydown', (e) => {
    const key = (e as KeyboardEvent).key;
    if (!(e.target as Element).closest('.map-anchor')) return;
    if (key === 'ArrowRight' || key === 'ArrowDown') setCur(cur + 1, true);
    else if (key === 'ArrowLeft' || key === 'ArrowUp') setCur(cur - 1, true);
    else if (key === 'Home') setCur(0, true);
    else if (key === 'End') setCur(anchors.length - 1, true);
    else return;
    userSeated = true;
    e.preventDefault();
  });
  frame.addEventListener('focusin', (e) => {
    const i = anchors.indexOf((e.target as Element).closest('.map-anchor') as SVGAElement);
    if (i >= 0) {
      userSeated = true;
      setCur(i);
    }
  });
}

/* ── Hover/focus labels ─────────────────────────────────────────────────── */

function labels(map: HTMLElement): void {
  const label = map.querySelector<HTMLElement>('.map-label');
  if (!label) return;
  const show = (a: Element): void => {
    label.textContent = a.getAttribute('aria-label');
    label.hidden = false;
    const wrap = map.getBoundingClientRect();
    const r = a.getBoundingClientRect();
    label.style.left = `${Math.max(8, r.left - wrap.left + r.width / 2 - label.offsetWidth / 2)}px`;
    label.style.top = `${r.top - wrap.top - label.offsetHeight - 6}px`;
  };
  const hide = (): void => {
    label.hidden = true;
  };
  for (const [over, out] of [
    ['mouseover', 'mouseout'],
    ['focusin', 'focusout'],
  ] as const) {
    map.addEventListener(over, (e) => {
      const a = (e.target as Element).closest('.map-anchor');
      if (a) show(a);
    });
    map.addEventListener(out, hide);
  }
}

/* ── Curiosities (dialog-pattern popovers) ──────────────────────────────── */

function curiosities(map: HTMLElement): void {
  const buttons = map.querySelector<HTMLElement>('[data-curio-buttons]');
  if (buttons) buttons.hidden = false; // keyboard route, enabled with JS
  for (const g of $$('[data-curiosity]', map)) g.classList.add('curio-hot');
  map.addEventListener('click', (e) => {
    const hot = (e.target as Element).closest('[data-curio], [data-curiosity]');
    if (!hot) return;
    const id = hot.getAttribute('data-curio') ?? hot.getAttribute('data-curiosity');
    document.querySelector<HTMLDialogElement>(`#curio-dialog-${id}`)?.showModal();
  });
}

/* ── Boot ───────────────────────────────────────────────────────────────── */

apply();
subscribeJournal(apply);

const map = document.querySelector<HTMLElement>('.world-map');
if (map) {
  const frame = map.querySelector('.map-frame');
  if (frame) rove(frame);
  labels(map);
  curiosities(map);
}
