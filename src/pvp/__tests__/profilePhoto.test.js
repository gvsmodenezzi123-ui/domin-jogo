import { describe, expect, it } from 'vitest';
import { TABLE_FACES } from '../../table/seats.js';
import { clearPhoto, getPhoto, savePhoto } from '../profilePhoto.js';
import { getOnlineProfile, myNetProfile, npcFace, tableFace } from '../onlineProfile.js';

describe('Versão 3.3: a foto do perfil', () => {
  it('só guarda imagem em data URL (e de tamanho pequeno)', () => {
    expect(savePhoto('https://exemplo.com/foto.jpg')).toBe(false);
    expect(savePhoto(`data:image/jpeg;base64,${'A'.repeat(70000)}`)).toBe(false);
    expect(savePhoto('data:image/jpeg;base64,AAAA')).toBe(true);
    expect(getPhoto()).toBe('data:image/jpeg;base64,AAAA');
  });

  it('com foto, a mesa online recebe um personagem (a foto nunca vai pela rede)', () => {
    savePhoto('data:image/jpeg;base64,AAAA');
    const net = myNetProfile();
    expect(TABLE_FACES).toContain(net.face);
    expect(JSON.stringify(net)).not.toContain('data:image');
    expect(tableFace()).toBe(net.face);
    clearPhoto();
    expect(getPhoto()).toBe(null);
    expect(tableFace()).toBe(npcFace(getOnlineProfile().selectedNpcId));
  });
});
