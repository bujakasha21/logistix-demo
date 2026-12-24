import type { Dictionary } from "../core";
import { ACCOUNT } from "./account";
import { APP } from "./app";
import { JOBS } from "./jobs";
import { PUBLIC } from "./public";
import { SHARED } from "./shared";

/** English by our text, split by area; a text used in two areas stands in shared.ts */
export const PARTS = { shared: SHARED, public: PUBLIC, account: ACCOUNT, app: APP, jobs: JOBS };

export const ENGLISH: Dictionary = { ...PUBLIC, ...ACCOUNT, ...APP, ...JOBS, ...SHARED };
