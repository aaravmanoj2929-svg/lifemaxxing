import type { Activity } from "../types";
import { one } from "./one";
import { three } from "./three";
import { two } from "./two";

export const library: Activity[] = [...one, ...two, ...three];
