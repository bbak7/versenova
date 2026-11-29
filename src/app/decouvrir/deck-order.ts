// Ordre du flux : aléatoire, infini, avec priorité aux cartes pas encore vues.

export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

/** Un nouveau tirage : cartes non vues d'abord, puis cartes déjà vues. Quand tout a été vu, la mémoire repart à zéro. */
export function nextCycle(pool: readonly string[], seen: ReadonlySet<string>, queued: ReadonlySet<string>, last?: string) {
  let unseen: string[] = [];
  let rest: string[] = [];
  for (const id of pool) {
    if (queued.has(id)) continue;
    (seen.has(id) ? rest : unseen).push(id);
  }
  let nextSeen: Set<string> = new Set(seen);
  if (!unseen.length) {
    const inPool = new Set(pool);
    nextSeen = new Set([...seen].filter((id) => !inPool.has(id)));
    unseen = rest;
    rest = [];
  }
  if (!unseen.length) unseen = [...pool];
  const cycle = [...shuffle(unseen), ...shuffle(rest)];
  if (cycle.length > 1 && cycle[0] === last) [cycle[0], cycle[1]] = [cycle[1], cycle[0]];
  return { cycle, seen: nextSeen };
}

/** Prolonge la file pour garder au moins `cur + 8` cartes devant l'utilisateur. */
export function extendSeq(seq: readonly string[], cur: number, pool: readonly string[], seen: ReadonlySet<string>) {
  let result = [...seq];
  let nextSeen: ReadonlySet<string> = seen;
  if (!pool.length) return { seq: result, seen: nextSeen };
  while (result.length < cur + 8) {
    const queued = new Set(result.slice(cur));
    const step = nextCycle(pool, nextSeen, queued, result[result.length - 1]);
    result = [...result, ...step.cycle];
    nextSeen = step.seen;
  }
  return { seq: result, seen: nextSeen };
}
