import { rank } from "./engine";
import { ctxFor } from "./samples";
import { activitiesOf } from "./store";
import type { Prefs, Profile } from "./types";

// Timer and reflection edits can replace a profile without changing planning
// inputs. Cache by immutable input references as well as the local date.
function computePlanning(profile: Profile, today: string) {
  const all = activitiesOf(profile);
  const byId = new Map(all.map((activity) => [activity.id, activity]));
  const ctx = ctxFor(profile, today);
  const ranked = rank(all, ctx);
  const reasons = new Map(ranked.map((item) => [item.activity.id, item.reason]));
  return { all, byId, ranked, reasons, ctx };
}

type Entry = { profile: Profile; today: string; value: ReturnType<typeof computePlanning> };
const cache = new WeakMap<Prefs, Entry>();

export function getPlanning(profile: Profile, today: string) {
  const entry = cache.get(profile.prefs);
  const previous = entry?.profile;
  if (
    entry?.today === today && previous &&
    previous.custom === profile.custom &&
    previous.customDomains === profile.customDomains &&
    previous.completions === profile.completions &&
    previous.favourites === profile.favourites &&
    previous.dismissed === profile.dismissed &&
    previous.moreLikeThis === profile.moreLikeThis &&
    previous.tooHard === profile.tooHard
  ) return entry.value;

  const value = computePlanning(profile, today);
  cache.set(profile.prefs, { profile, today, value });
  return value;
}
