// Orion en application : une fenêtre à elle, le serveur local lancé et arrêté avec elle.
const { app, BrowserWindow, dialog, Menu, shell, session, systemPreferences } = require('electron');
const { spawn } = require('node:child_process'); const fs = require('node:fs'); const net = require('node:net'); const os = require('node:os'); const path = require('node:path');
const RACINE = path.resolve(__dirname, '..'); const MAC = process.platform === 'darwin';
const DON = process.env.ORION_DONNEES ?? (MAC ? path.join(os.homedir(), 'Library/Application Support/Orion') : path.join(os.homedir(), '.local/share/orion'));
fs.mkdirSync(DON, { recursive: true, mode: 0o700 }); app.setPath('userData', path.join(DON, 'fenetre')); app.setName('Orion'); for (const s of ['disable-component-update', 'disable-background-networking']) app.commandLine.appendSwitch(s); // Chromium ne contacte personne de lui-même
let fen = null, srv = null, port = 0, pretLe = null, ferme = false; const attente = []; const JOURNAL = path.join(DON, 'journal.log');
const pack = a => a.find(x => /\.(orion|json)$/i.test(x) && fs.existsSync(x));
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', (_, argv) => { if (fen) { if (fen.isMinimized()) fen.restore(); fen.focus(); } const f = pack(argv.slice(1)); if (f) void importer(f); });
  app.on('open-file', (e, f) => { e.preventDefault(); if (pretLe) void importer(f); else attente.push(f); });
  app.whenReady().then(demarrer).catch(echec);
}
const url = () => `http://localhost:${port}`;
const sante = async p => { try { const r = await fetch(`http://localhost:${p}/api/sante`, { signal: AbortSignal.timeout(900) }); return r.ok ? await r.json() : null; } catch { return null; } };
const libre = p => new Promise(ok => { const s = net.createServer(); s.once('error', () => ok(0)); s.listen(p, '127.0.0.1', () => { const n = s.address().port; s.close(() => ok(n)); }); });
async function serveur() {
  const voulu = +(process.env.ORION_PORT ?? 4173); const s = await sante(voulu); if (s?.orion && s.donnees === DON) { port = voulu; return; } // déjà lancé dans un terminal : on s'y raccorde
  port = await libre(voulu) || await libre(0); const j = fs.openSync(JOURNAL, 'w', 0o600);
  srv = spawn(process.execPath, ['--no-warnings', path.join(RACINE, 'dist-server/orion.mjs')], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', ORION_PORT: String(port), ORION_DONNEES: DON }, stdio: ['ignore', j, j, 'ipc'] }); fs.closeSync(j);
  await new Promise((ok, ko) => { const h = setTimeout(() => ko(new Error('Le moteur d’Orion met trop de temps à démarrer.')), 30000); srv.once('message', () => { clearTimeout(h); ok(); }); srv.once('error', ko); srv.once('exit', c => { clearTimeout(h); ko(new Error(`Le moteur d’Orion s’est arrêté (code ${c}).`)); }); });
  srv.on('exit', () => { srv = null; if (!ferme) { dialog.showErrorBox('Orion', `Le moteur s’est arrêté. Rouvre Orion.\nJournal : ${JOURNAL}`); app.quit(); } });
}
async function demarrer() {
  await serveur(); const notre = u => { try { return new URL(u).origin === url(); } catch { return false; } };
  // Micro seulement, et seulement pour Orion. Tout le reste est refusé.
  session.defaultSession.setPermissionRequestHandler(async (wc, p, cb, d) => { if (p !== 'media' || !notre(wc.getURL()) || (d.mediaTypes ?? []).includes('video')) return cb(false); cb(MAC ? await systemPreferences.askForMediaAccess('microphone') : true); });
  session.defaultSession.setPermissionCheckHandler((_, p, o, d) => p === 'media' && notre(o) && d?.mediaType !== 'video');
  menu(); fenetre(notre); pretLe = new Promise(ok => fen.webContents.once('did-finish-load', ok));
  await pretLe; const f = pack(process.argv.slice(1)); if (f && !MAC) attente.push(f); for (const x of attente.splice(0)) await importer(x);
}
function fenetre(notre) {
  fen = new BrowserWindow({ width: 1360, height: 860, minWidth: 420, minHeight: 560, title: 'Orion', backgroundColor: '#01040a', show: false, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, autoplayPolicy: 'no-user-gesture-required' } });
  fen.once('ready-to-show', () => fen.show()); fen.on('closed', () => { fen = null; }); fen.on('page-title-updated', e => e.preventDefault());
  fen.webContents.setWindowOpenHandler(({ url: u }) => { if (/^https:\/\//.test(u)) void shell.openExternal(u); return { action: 'deny' }; });
  fen.webContents.on('will-navigate', (e, u) => { if (!notre(u)) { e.preventDefault(); if (/^https:\/\//.test(u)) void shell.openExternal(u); } });
  void fen.loadURL(url());
}
const boite = o => fen ? dialog.showMessageBox(fen, o) : dialog.showMessageBox(o);
/** Ouvre un pack de cours : mêmes règles que « Restaurer » dans Orion, les autres données ne bougent pas. */
async function importer(f) {
  try { const x = JSON.parse(await fs.promises.readFile(f, 'utf8')); if (x?.format !== 'orion' || typeof x.donnees !== 'object') throw new Error('Ce fichier n’est pas un pack Orion.');
    const r = await fetch(url() + '/api/docs/lot', { method: 'POST', headers: { 'content-type': 'application/json', 'x-orion': '1' }, body: JSON.stringify(x.donnees) }), j = await r.json(); if (!r.ok) throw new Error(j.erreur ?? 'Enregistrement impossible.');
    const n = k => (x.donnees[k] ?? []).length; fen?.webContents.reload(); if (!process.env.ORION_SANS_BOITE) await boite({ type: 'info', message: 'Tes cours sont dans Orion.', detail: `${n('documents')} documents, ${n('questions')} questions, ${n('programme')} cours au programme.`, buttons: ['Continuer'] });
  } catch (e) { if (process.env.ORION_SANS_BOITE) console.error(e.message); else await boite({ type: 'error', message: 'Import impossible', detail: e instanceof SyntaxError ? 'Fichier illisible ou incomplet.' : e.message }); }
}
function menu() {
  const choisir = async () => { const r = await dialog.showOpenDialog(fen, { title: 'Ouvrir un pack de cours', filters: [{ name: 'Pack Orion', extensions: ['orion', 'json'] }], properties: ['openFile'] }); if (r.filePaths[0]) await importer(r.filePaths[0]); };
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(MAC ? [{ label: 'Orion', submenu: [{ role: 'about', label: 'À propos d’Orion' }, { type: 'separator' }, { role: 'hide', label: 'Masquer Orion' }, { role: 'hideOthers', label: 'Masquer les autres' }, { type: 'separator' }, { role: 'quit', label: 'Quitter Orion' }] }] : []),
    { label: 'Fichier', submenu: [{ label: 'Ouvrir un pack de cours…', accelerator: 'CmdOrCtrl+O', click: () => void choisir() }, { label: 'Dossier de mes données', click: () => void shell.openPath(DON) }, { type: 'separator' }, MAC ? { role: 'close', label: 'Fermer la fenêtre' } : { role: 'quit', label: 'Quitter' }] },
    { label: 'Édition', submenu: [{ role: 'undo', label: 'Annuler' }, { role: 'redo', label: 'Rétablir' }, { type: 'separator' }, { role: 'cut', label: 'Couper' }, { role: 'copy', label: 'Copier' }, { role: 'paste', label: 'Coller' }, { role: 'selectAll', label: 'Tout sélectionner' }] },
    { label: 'Présentation', submenu: [{ role: 'reload', label: 'Recharger' }, { type: 'separator' }, { role: 'resetZoom', label: 'Taille réelle' }, { role: 'zoomIn', label: 'Agrandir' }, { role: 'zoomOut', label: 'Réduire' }, { type: 'separator' }, { role: 'togglefullscreen', label: 'Plein écran' }] }]));
}
function echec(e) { ferme = true; dialog.showErrorBox('Orion n’a pas pu démarrer', `${e?.message ?? e}\n\nJournal : ${JOURNAL}`); app.quit(); }
app.on('window-all-closed', () => app.quit()); // une seule fenêtre : la fermer quitte Orion et libère le micro
app.on('before-quit', () => { ferme = true; if (srv) srv.kill('SIGTERM'); });
