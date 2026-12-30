import { useEffect } from 'preact/hooks';
import type { Evenement } from '../../spark';
/** Ce qui s'est réellement passé dans l'application. Les écrans signalent ; l'esprit d'Orion écoute. */
type Fait = Omit<Evenement, 'date'> & { date?: number }; const abo = new Set<(f: Fait) => void>();
export const signaler = (f: Fait) => abo.forEach(x => x(f)); export const surFait = (f: (x: Fait) => void) => { abo.add(f); return () => { abo.delete(f); }; };
/** Exercice ou épreuve en cours : Orion ne prend pas la parole pendant que l'on réfléchit. */
export type Travail = 'libre' | 'exercice' | 'examen'; const pile: Travail[] = []; export const travail = (): Travail => pile.includes('examen') ? 'examen' : pile.length ? 'exercice' : 'libre';
export const useTravail = (t: Travail) => useEffect(() => { if (t === 'libre') return; pile.push(t); return () => { pile.splice(pile.indexOf(t), 1); }; }, [t]);
