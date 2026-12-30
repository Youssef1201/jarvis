/** Accès à la base. L'interface est celle de Cloudflare D1 ; `serveur.ts` en fournit une identique au-dessus de SQLite. */
export interface Requete { bind(...v: unknown[]): Requete; first<T = any>(): Promise<T | null>; all<T = any>(): Promise<{ results: T[] }>; run(): Promise<{ meta: { changes: number } }> }
export interface Base { prepare(sql: string): Requete; batch(l: Requete[]): Promise<unknown[]> }
export interface Env {
  DB: Base; ASSETS?: { fetch(r: Request | string | URL): Promise<Response> }; AI?: { run(m: string, x: unknown): Promise<any> };
  /** Secrets, jamais dans le code ni dans la base : code d'accès (obligatoire) et clé Anthropic (facultative ici). */
  ORION_CODE?: string; ANTHROPIC_API_KEY?: string;
  /** Réservé aux essais : adresse d'un faux service. */
  TEST_API?: string; TEST_EPMC?: string;
}
export interface Ctx { waitUntil(p: Promise<unknown>): void }
const SCHEMA = 3; const TABLES = [
  'CREATE TABLE IF NOT EXISTS config(k TEXT PRIMARY KEY, v TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS docs(col TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, seq INTEGER NOT NULL, maj INTEGER NOT NULL, sup INTEGER NOT NULL DEFAULT 0, taille INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(col, id))',
  'CREATE INDEX IF NOT EXISTS docs_seq ON docs(seq, col, id, taille)',
  'CREATE TABLE IF NOT EXISTS sessions(h TEXT PRIMARY KEY, nom TEXT, cree INTEGER, vu INTEGER, expire INTEGER)',
  'CREATE TABLE IF NOT EXISTS essais(qui TEXT, quand INTEGER)',
  'CREATE TABLE IF NOT EXISTS defis(d TEXT PRIMARY KEY, usage TEXT, expire INTEGER)',
  'CREATE TABLE IF NOT EXISTS passes(id TEXT PRIMARY KEY, cle TEXT, alg INTEGER, compteur INTEGER, nom TEXT, cree INTEGER, vu INTEGER)',
  'CREATE TABLE IF NOT EXISTS depenses(id INTEGER PRIMARY KEY, mois TEXT, quand INTEGER, modele TEXT, genre TEXT, entree INTEGER, sortie INTEGER, lu INTEGER, ecrit INTEGER, cout REAL)',
  'CREATE INDEX IF NOT EXISTS depenses_mois ON depenses(mois)',
  'CREATE TABLE IF NOT EXISTS reserves(id TEXT PRIMARY KEY, genre TEXT, montant REAL, expire INTEGER)',
  'CREATE TABLE IF NOT EXISTS cache(h TEXT PRIMARY KEY, texte TEXT, quand INTEGER)',
  'CREATE TABLE IF NOT EXISTS abonnes(point TEXT PRIMARY KEY, p256dh TEXT, auth TEXT, nom TEXT, cree INTEGER, echecs INTEGER DEFAULT 0)',
  "INSERT OR IGNORE INTO config(k, v) VALUES('compteur', '0'), ('epoque', '1')",
  `INSERT OR REPLACE INTO config(k, v) VALUES('schema', '${SCHEMA}')`];
const pretes = new WeakMap<object, Promise<void>>();
/** Crée les tables au premier passage. Le déploiement n'exige donc aucune commande de migration. */
export function preparer(db: Base): Promise<void> { let p = pretes.get(db); if (!p) { p = (async () => { try { const x = await db.prepare("SELECT v FROM config WHERE k='schema'").first<{ v: string }>(); if (x && +x.v === SCHEMA) return; } catch { /* base neuve */ } await db.batch(TABLES.map(t => db.prepare(t))); })(); p.catch(() => pretes.delete(db)); pretes.set(db, p); } return p; }
export const lireConf = async (db: Base, k: string) => (await db.prepare('SELECT v FROM config WHERE k=?').bind(k).first<{ v: string }>())?.v ?? null;
export const poserConf = (db: Base, k: string, v: string | null) => v === null ? db.prepare('DELETE FROM config WHERE k=?').bind(k).run() : db.prepare('INSERT OR REPLACE INTO config(k, v) VALUES(?, ?)').bind(k, v).run();
export class Refus extends Error { constructor(public statut: number, message: string, public code = '') { super(message); } }
