// Safari's GitHub web uploader drops folders, so files are uploaded flat with "__" standing for "/"
// (e.g. src__app__page.tsx). This moves them back into place before `next build`. Safe to run anytime.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
let moved = 0;
for (const name of fs.readdirSync(root)) {
  if (!name.includes("__") || name.startsWith(".")) continue;
  const src = path.join(root, name);
  if (!fs.statSync(src).isFile()) continue;
  const dest = path.join(root, ...name.split("__"));
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.renameSync(src, dest);
  moved++;
}
console.log(moved ? `restore-folders: moved ${moved} files into their folders` : "restore-folders: nothing to move");
