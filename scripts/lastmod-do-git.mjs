// ============================================================
// lastmod-do-git.mjs — a data do `lastmod` de cada rota do sitemap (#639).
//
// O `lastmod` vinha escrito à mão no public-routes.json e ficou parado em
// julho/2026: ninguém lembra de mexer nele quando mexe na página. Agora ele é a
// data do último commit que tocou os arquivos da página, declarados no campo
// `arquivos` da rota. Mudou a página, mudou a data; não mudou, a data fica.
//
// A data escrita (`sitemap.lastmod`) continua existindo como RESERVA, para
// quando o histórico do git não responde:
//   - o build roda fora de um repositório git (sem `.git`);
//   - o clone é raso (a Vercel clona com profundidade limitada) e o último
//     commit dos arquivos ficou fora dele. Num clone raso, o commit da borda
//     aparece como se tivesse CRIADO todos os arquivos, então a data dele
//     seria uma mentira mais nova que a real. Por isso um commit da borda
//     conta como "sem histórico", e a rota cai na data escrita.
// ============================================================
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

/** Roda o git e devolve a saída sem espaços, ou null se o git falhar. */
export function rodarGit(args, cwd) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

/** Os commits da borda de um clone raso (vazio se o clone é completo). */
export function commitsDaBorda(git) {
  const absoluto = git(["rev-parse", "--path-format=absolute", "--git-path", "shallow"]);
  if (!absoluto || !existsSync(absoluto)) return new Set();
  return new Set(
    readFileSync(absoluto, "utf8")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean),
  );
}

/**
 * A data (AAAA-MM-DD) do último commit que tocou algum dos `arquivos`, ou null
 * se o histórico não sabe responder (sem git, sem commit, commit da borda).
 *
 * `git` é injetável para o teste: recebe os argumentos e devolve a saída, ou
 * null se falhar.
 */
export function dataDoUltimoCommit(arquivos, git, borda = new Set()) {
  if (!arquivos || arquivos.length === 0) return null;
  const saida = git(["log", "-1", "--format=%H %cs", "--", ...arquivos]);
  if (!saida) return null;
  const [hash, data] = saida.split(/\s+/);
  if (!hash || !/^\d{4}-\d{2}-\d{2}$/.test(data ?? "")) return null;
  if (borda.has(hash)) return null;
  return data;
}

/**
 * O `lastmod` de uma rota: o do git quando ele responde, senão a data escrita.
 * Devolve também a origem, para o log do build dizer de onde veio cada data.
 */
export function lastmodDaRota(rota, git, borda) {
  const doGit = dataDoUltimoCommit(rota.arquivos, git, borda);
  if (doGit) return { lastmod: doGit, origem: "git" };
  return { lastmod: rota.sitemap.lastmod, origem: "escrita" };
}
