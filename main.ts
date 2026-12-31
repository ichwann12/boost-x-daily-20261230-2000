// Boost-X entry validator for boost-x-daily-20261230-2000.
// Reads POSTS.json beside this file, checks every listed X post address,
// and writes a deterministic summary into the grader output directory.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const postsPath = join(here, "POSTS.json");

type PostRef = { url: string; handle: string; id: string };

function parsePost(raw: unknown, index: number): PostRef {
  if (typeof raw !== "string") {
    throw new Error(`posts[${index}] must be a string URL`);
  }
  const match = raw.match(
    /^https:\/\/(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)\/?$/,
  );
  if (!match) {
    throw new Error(`posts[${index}] is not an X status URL: ${raw}`);
  }
  return { url: raw, handle: match[1], id: match[2] };
}

function loadPosts(): PostRef[] {
  const parsed: unknown = JSON.parse(readFileSync(postsPath, "utf8"));
  if (typeof parsed !== "object" || parsed === null || !("posts" in parsed)) {
    throw new Error("POSTS.json must be an object with a posts array");
  }
  const list = (parsed as { posts: unknown }).posts;
  if (!Array.isArray(list)) {
    throw new Error("POSTS.json posts must be an array");
  }
  if (list.length > 4) {
    throw new Error(`POSTS.json lists ${list.length} posts; at most 4 allowed`);
  }
  const refs = list.map(parsePost);
  const ids = new Set(refs.map((ref) => ref.id));
  if (ids.size !== refs.length) {
    throw new Error("POSTS.json contains a duplicate post id");
  }
  // The bounty takes every post from one public X account, so a mixed
  // handle list is a mistake worth failing loudly before submission.
  const handles = new Set(refs.map((ref) => ref.handle.toLowerCase()));
  if (handles.size > 1) {
    throw new Error(
      `POSTS.json mixes X accounts: ${[...handles].sort().join(", ")}`,
    );
  }
  return refs;
}

function main(): void {
  const refs = loadPosts();
  const summary = {
    competition: "boost-x-daily-20261230-2000",
    count: refs.length,
    account: refs.length ? refs[0].handle : null,
    handles: [...new Set(refs.map((ref) => ref.handle))].sort(),
    postIds: refs.map((ref) => ref.id),
    posts: refs.map((ref) => ref.url),
    valid: true,
  };
  const outDir =
    process.env.MAKEFUN_OUTPUT_DIR ||
    process.env.MAKEFUN_BOT_DIR ||
    join(here, "output");
  mkdirSync(outDir, { recursive: true });
  const body = JSON.stringify(summary, null, 2) + "\n";
  writeFileSync(join(outDir, "summary.json"), body, { mode: 0o644 });
  console.log(`validated ${refs.length} post(s); wrote summary.json`);
}

main();
