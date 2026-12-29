import { TERRITOIRES } from '../donnees/myologie';
/** Muscle recevant aussi un autre nerf : une lésion isolée ne l'éteint pas complètement. */
export const doubleInnervation = (x: { n: string }) => Object.values(TERRITOIRES).filter(t => t.filtre.test(x.n)).length > 1 || /accessoire/i.test(x.n);
