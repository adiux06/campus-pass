import { cpSync } from "node:fs";
// Merge into Spring resources without deleting any other static content.
cpSync("dist", "../src/main/resources/static", { recursive: true });
