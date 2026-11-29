import { createContext } from 'react';

/**
 * Versão 3.8: as fotos de perfil das cadeiras ({ id da cadeira: data URL }), que chegam no
 * saguão (o espelho da mesa não leva as fotos, para não pesar a cada jogada).
 */
export const SeatPhotoContext = createContext(null);
