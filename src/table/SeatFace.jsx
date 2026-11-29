import { createContext, useContext } from 'react';
import RivalAvatar from '../components/RivalAvatar.jsx';

/**
 * Versão 3.8: as fotos de perfil das cadeiras ({ id da cadeira: data URL }), que chegam no
 * saguão (o espelho da mesa não leva as fotos, para não pesar a cada jogada).
 */
export const SeatPhotoContext = createContext(null);

/** O rosto de uma cadeira: a foto do perfil, se a pessoa usa foto; senão, o personagem. */
export default function SeatFace({ seat, size, mood = 'idle', smoke = false, photo = undefined }) {
  const photos = useContext(SeatPhotoContext);
  const src = photo !== undefined ? photo : (photos?.[seat?.id] ?? seat?.photo ?? null);
  if (src) return <img className="seat-photo" src={src} alt="" width={size} height={size} draggable={false} style={{ width: size, height: size }} />;
  return <RivalAvatar rival={{ art: seat?.face ?? 'tioZe', name: seat?.name }} mood={mood} size={size} smoke={smoke} />;
}
