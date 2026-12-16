import { readFileSync } from "node:fs";
import { join } from "node:path";

export const directory = join(process.cwd(), "src/lib/watercolor");
export const header = readFileSync(join(directory, "header.html"), "utf8");
export const footer = readFileSync(join(directory, "footer.html"), "utf8");
