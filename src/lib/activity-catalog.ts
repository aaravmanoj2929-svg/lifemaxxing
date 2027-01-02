import { library } from "./activities";
import type { Activity } from "./types";

const cache = new WeakMap<Activity[], { all: Activity[]; byId: Map<string, Activity> }>();
const indexes = new WeakMap<Activity[], Map<string, Activity>>();

export function getActivityIndex(all: Activity[]) {
  let index = indexes.get(all);
  if (!index) {
    index = new Map(all.map((activity) => [activity.id, activity]));
    indexes.set(all, index);
  }
  return index;
}

export function getActivityCatalog(custom: Activity[]) {
  let catalog = cache.get(custom);
  if (!catalog) {
    const all = [...library, ...custom];
    catalog = { all, byId: getActivityIndex(all) };
    cache.set(custom, catalog);
  }
  return catalog;
}
