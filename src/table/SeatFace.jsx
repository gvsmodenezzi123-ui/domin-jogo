import { useContext } from 'react';
import RivalAvatar from '../components/RivalAvatar.jsx';
import { SeatPhotoContext } from './seatPhotos.js';
import { faceOf } from '../character/charFaces.js';

/** O rosto de uma cadeira: a foto do perfil, se a pessoa usa foto; senão, o personagem. */
export default function SeatFace({ seat, size, mood = 'idle', smoke = false, photo = undefined }) {
  const photos = useContext(SeatPhotoContext);
  const src = photo !== undefined ? photo : (photos?.[seat?.id] ?? seat?.photo ?? null);
  if (src) return <img className="seat-photo" src={src} alt="" width={size} height={size} draggable={false} style={{ width: size, height: size }} />;
  // versão 4.0: o personagem do criador de quem tem um
  return <RivalAvatar rival={{ art: faceOf(seat), name: seat?.name }} mood={mood} size={size} smoke={smoke} />;
}
