// Copia do frontend/ só o que a calculadora precisa para rodar (sem testes, node_modules nem documentos)
// para desktop/dist, que o Tauri embute no executável.
import { cpSync, rmSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const front = join(aqui, "..", "frontend");
const dist = join(aqui, "dist");

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
for (const item of ["index.html", "styles.css", "js", "assets", "vendor"]) {
  cpSync(join(front, item), join(dist, item), { recursive: true });
}
console.log("front copiado para desktop/dist");
