import type { Group } from 'three';
import { RenderBudget } from './RenderBudget';

// Start the selected GLB in parallel with both room chunks on direct entry.
// Before the proxy exists only the zone and scene lifetime govern the transfer.
async function download(visible: () => boolean, signal: AbortSignal) {
  const active = () => visible() && !signal.aborted;
  if (!active()) return null;
  const budget = new RenderBudget(window.innerWidth, navigator);
  const tier = budget.tier === 2 ? 'full' : 'lite';
  const request = new AbortController();
  const cancel = () => request.abort();
  signal.addEventListener('abort', cancel, { once: true });
  // The museum may remain mounted while the user travels to a different wing.
  const watch = setInterval(() => {
    if (!active()) cancel();
  }, 250);
  let data: ArrayBuffer;
  try {
    const res = await fetch('./models/milo-room-' + tier + '.glb', {
      signal: request.signal,
      priority: 'low',
    });
    if (!res.ok) throw Error('345 HTTP ' + res.status);
    data = await res.arrayBuffer();
  } catch (error) {
    if (request.signal.aborted) return null;
    throw error;
  } finally {
    clearInterval(watch);
    signal.removeEventListener('abort', cancel);
  }
  return active() ? { data, tier } : null;
}

function start(visible: () => boolean, signal: AbortSignal) {
  // A failed or abandoned room import may never consume this promise.
  // Observe rejections immediately without swallowing errors at the point of use.
  const ready = Promise.all([import('./MiloRoom'), download(visible, signal)])
    .then(([{ prepare }, file]) => file && visible() && !signal.aborted ? prepare(file) : null);
  void ready.catch(() => {});
  return ready;
}
export type MiloLoad = ReturnType<typeof start>;
export function discardMilo(load?: MiloLoad) {
  void load?.then(finish => finish?.(), () => {});
}

let opening: ((parent: Group, signal: AbortSignal) => MiloLoad) | undefined;

// Only this explicit stop is guaranteed to start in 345. Never preload the
// hall for the general Paris link, neighbouring rooms or the courtyard.
export function primeMilo(params: URLSearchParams) {
  if (opening || params.get('dest') !== 'louvre' || params.get('at') !== 'venus' ||
      params.has('boat') || params.has('eiffel')) return;
  void import('./MuseumRooms').catch(() => {});
  const life = new AbortController();
  let zone: Group | undefined;
  const load = start(() => !zone || zone.visible, life.signal);
  const cancel = () => life.abort();
  const timeout = setTimeout(() => {
    opening = undefined;
    cancel();
    discardMilo(load);
  }, 8000);
  opening = (parent, signal) => {
    clearTimeout(timeout);
    opening = undefined;
    zone = parent;
    if (signal.aborted || !zone.visible) cancel();
    else {
      signal.addEventListener('abort', cancel, { once: true });
      const detach = () => signal.removeEventListener('abort', cancel);
      void load.then(detach, detach);
    }
    return load;
  };
}

export function beginMilo(parent: Group, signal: AbortSignal): MiloLoad {
  return opening ? opening(parent, signal) : start(() => parent.visible, signal);
}

export type MiloFile = Awaited<ReturnType<typeof download>>;

export async function installMilo(parent: Group, proxy: Group, signal: AbortSignal, entry?: MiloLoad) {
  if (signal.aborted || !parent.visible || proxy.parent !== parent) {
    discardMilo(entry);
    return false;
  }
  const finish = await (entry ?? beginMilo(parent, signal));
  if (!finish) return false;
  return signal.aborted ? finish() : finish(parent, proxy);
}
