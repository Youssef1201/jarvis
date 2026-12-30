import { mots, norm, parente } from '../../spark/alea';
/** Tours de parole : savoir si l'autre a fini, et ne pas se répondre à soi-même. */
const SUSPENS = /\b(et|ou|mais|donc|car|que|qui|quoi|dont|où|de|du|des|le|la|les|un|une|à|au|aux|en|dans|sur|sous|par|pour|avec|sans|si|parce|puisque|comme|quand|alors|enfin|euh+|heu+|hum+|je|tu|il|elle|on|nous|vous|ils|mon|ma|mes|ton|ta|tes|son|sa|ses|ce|cet|cette|ces|est|sont|c'est|genre|voilà)$/i;
/** Temps de silence à laisser avant de prendre la parole, selon la phrase entendue. */
export function patience(texte: string): number { const t = texte.trim().replace(/[\s.…]+$/, m => /…|\.\.\./.test(m) ? '…' : ''); if (!t) return 1.6; if (/[…,;:-]$/.test(t) || SUSPENS.test(t.replace(/[.?!…]+$/, ''))) return 1.9; if (/[?!]$/.test(texte.trim())) return .55; const n = t.split(/\s+/).length; return n <= 2 ? .75 : /[.]$/.test(texte.trim()) ? .65 : .95; }
/** Le micro a-t-il simplement entendu Orion ? Compare ce qui est transcrit à ce qu'il était en train de dire. */
export function estEcho(entendu: string, dit: string): boolean { const a = norm(entendu).split(' ').filter(Boolean); if (!a.length || !dit) return false; const d = ` ${norm(dit)} `; if (a.length <= 2) return a.every(m => d.includes(` ${m} `)) && !/^(stop|attends?|attendez|non|oui|pause|silence|orion|chut|ok)$/.test(a[0]); let n = 0; for (let i = 0; i + 1 < a.length; i++) if (d.includes(` ${a[i]} ${a[i + 1]} `)) n++; return n / (a.length - 1) > .55 || parente(mots(entendu), mots(dit)) > .8; }
/** « Mm », « d'accord » : il suit, il n'interrompt pas. Sauf si on venait de lui poser une question. */
export const acquiesce = (t: string, dit: string) => /^(hum+|h?mm+|ok(ay)?|d.accord|oui|ouais|ah( oui)?|je vois|exact(ement)?|d.acc|bien s[ûu]r)[\s.!,]*$/i.test(t.trim()) && !/\?["»)]*\s*$/.test(dit.trim());
export interface Hote { parle(): boolean; occupe(): boolean; /** Ce qu'Orion dit ou vient de dire. */ dit(): string; /** Niveau de sa propre voix, 0 à 1. */ reference(): number; suspendre(): void; reprendre(): void; couper(): void; fin(raison?: string): void }
/** Conversation à partir d'un flux de texte (dictée de Claude, reconnaissance du navigateur). */
export class FluxTexte {
  private acc = ''; private part = ''; private pris = ''; private h = 0; private dernier = 0; private coupe = false; constructor(private o: Hote, private rendre: (t: string, dernier: number) => void, private partiel: (t: string) => void, private delai = (f: () => void, ms: number) => setTimeout(f, ms) as unknown as number) {}
  recevoir(texte: string, fini: boolean) {
    const t = texte.trim(); if (this.pris && t && (estEcho(t, this.pris) || norm(this.pris).startsWith(norm(t)))) { if (fini) this.pris = ''; return; } if (fini) this.pris = ''; const dit = this.o.dit(); if (dit && t && estEcho(t, dit)) { if (fini) this.part = ''; return; } if (this.o.parle() && acquiesce(t, dit)) { if (fini) this.part = ''; return; }
    if (fini) { this.acc = (this.acc + ' ' + t).trim(); this.part = ''; } else this.part = t; const tout = (this.acc + ' ' + this.part).trim(); if (!tout) return; this.dernier = performance.now(); if (this.o.parle() && !this.coupe && (norm(tout).split(' ').length >= 2 || /^(stop|attends|attendez|non|orion|pause|chut)/i.test(tout))) { this.coupe = true; this.o.couper(); } this.partiel(tout); clearTimeout(this.h); this.h = this.delai(() => this.clore(), patience(tout) * 1000 + (fini ? 0 : 250));
  }
  private clore() { const t = (this.acc + ' ' + this.part).trim(); this.pris = this.part; this.acc = this.part = ''; this.coupe = false; if (t) this.rendre(t, this.dernier); }
  arreter() { clearTimeout(this.h); }
}
