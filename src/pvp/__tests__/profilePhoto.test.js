import { describe, expect, it } from 'vitest';
import { clearPhoto, getNetPhoto, getPhoto, getPhotoUse, getRawPhoto, isNetPhoto, savePhoto, setPhotoUse } from '../profilePhoto.js';
import { getOnlineProfile, myNetProfile, npcFace, tableFace } from '../onlineProfile.js';

const BIG = 'data:image/jpeg;base64,BIG';
const NET = 'data:image/jpeg;base64,NET';

describe('Versão 3.8: a foto do perfil', () => {
  it('só guarda imagem em data URL (e não gigante); a da rede só JPEG pequeno', () => {
    expect(savePhoto('https://exemplo.com/foto.jpg')).toBe(false);
    expect(savePhoto(`data:image/jpeg;base64,${'A'.repeat(200000)}`)).toBe(false);
    expect(isNetPhoto(`data:image/jpeg;base64,${'A'.repeat(20000)}`)).toBe(false);
    expect(isNetPhoto('data:image/png;base64,AAAA')).toBe(false);
    expect(savePhoto(BIG, NET)).toBe(true);
    expect(getPhoto()).toBe(BIG);
  });

  it('com a foto em uso, ela vai pela rede; o personagem não é mais sorteado', () => {
    savePhoto(BIG, NET);
    expect(getPhotoUse()).toBe('foto');
    expect(myNetProfile().photo).toBe(NET);
    expect(tableFace()).toBe(npcFace(getOnlineProfile().selectedNpcId));
  });

  it('escolhendo o personagem, a foto fica guardada mas não vai', () => {
    savePhoto(BIG, NET);
    setPhotoUse('personagem');
    expect(getPhoto()).toBe(null);
    expect(getRawPhoto()).toBe(BIG);
    expect(getNetPhoto()).toBe(null);
    expect(myNetProfile().photo).toBeUndefined();
    setPhotoUse('foto');
    clearPhoto();
    expect(getPhotoUse()).toBe('personagem');
    expect(myNetProfile().photo).toBeUndefined();
  });
});
