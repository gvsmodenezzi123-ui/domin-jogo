import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/400.css';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import WideRoom from './components/WideRoom.jsx';
import { applyReducedMotion, applyVisual, applyGraphics } from './components/motion.js';
import { loadSettings } from './engine/progress.js';
import { installChunkRecovery, installTouchGuards, installViewportFit, registerServiceWorker } from './pwa.js';
import CrashBoundary from './components/CrashScreen.jsx';
import { installBoneGrain } from './components/art/boneTexture.js';
import { canForceLandscape, enterLandscape } from './components/landscapeLock.js';
import { installPixelSkins } from './components/art/uiPixels.js';
import { installHudVolume } from './components/art/hudVolume.js';
import { installNovoVolume } from './components/art/novoVolume.js';
import { installMenuVolume } from './components/art/menuVolume.js';
import { installOnlineArt } from './components/art/onlineArt.js';
import { getOnlineProfile, settleAbandonedStakes, updateOnlineProfile, watchChallengeFrames } from './pvp/onlineProfile.js';
import { loadNovoBack } from './components/art/novoBacks.js';
import { preloadCast } from './components/art/castHD.js';
import { prepareChar, setOwnChar } from './character/charRender.js';
import { startCloud } from './cloud/cloudSync.js';
import { startLocalBackup } from './cloud/localBackup.js';
import { installHitstop } from './components/hitstop.js';

installTouchGuards();
installChunkRecovery();
// versão 4.1: o save protegido. Primeiro a cópia do próprio aparelho (se o save sumiu, volta com
// ela); depois a nuvem (entra sozinha, junta e grava o que mudar)
startLocalBackup()
  .then((reloading) => {
    if (!reloading) startCloud();
  })
  .catch(() => startCloud());
installViewportFit();
installBoneGrain();
installPixelSkins();
installHudVolume();
installNovoVolume();
installMenuVolume();
installOnlineArt();
// Versão 1.1: o congelamento da mesa nas jogadas de alto impacto escuta o canal de efeitos
installHitstop();
// versão 3.1: as molduras dos desafios vencidos entram na conta (e as próximas, na hora)
watchChallengeFrames();
// versão 4.1: aposta retida de mesa que nunca voltou (o app fechou no meio) entra no livro-caixa
try {
  settleAbandonedStakes();
} catch {
  /* sem storage */
}
// versão 3.4: quem tinha escolhido Pretas/Prateadas nas OPÇÕES (que saiu de lá) segue com elas
// no PERFIL, se ainda não tiver pedra equipada (abrir ou não continua valendo pela campanha)
try {
  const old = loadSettings().onlineTiles;
  if ((old === 'onyx' || old === 'silver') && !getOnlineProfile().equippedTileSkin) updateOnlineProfile({ equippedTileSkin: old });
} catch {
  /* sem storage */
}
registerServiceWorker();
// versão 2.46: os personagens em volume chegam em segundo plano (enquanto isso, o desenho antigo)
preloadCast();
// versão 4.0: o seu personagem do criador já vai sendo desenhado (o que está guardado chega na hora)
try {
  const myChar = getOnlineProfile().char;
  if (myChar) {
    setOwnChar(myChar);
    prepareChar(myChar, ['front', 'side', 'frontG', 'sideG'], 2);
  }
} catch {
  /* sem storage */
}
// as animações reduzidas valem desde o 1º quadro (a abertura lê isso ao montar, antes dos efeitos do App)
applyReducedMotion(loadSettings().reducedMotion);
// versão 1.1.1: os gráficos leves (no Android, sozinhos) já valem antes da primeira tela
applyGraphics(loadSettings().graphics);
applyVisual(loadSettings().visual);
// versão 2.50: o salão em volume da tela inicial já vem chegando enquanto a abertura passa
if (loadSettings().visual !== 'classico') {
  void Promise.all([loadNovoBack('title'), loadNovoBack('titleFront')]).then(() => {
    // o balcão e as maletas vêm logo atrás (o NOVO JOGO abre sem esperar)
    void loadNovoBack('counter');
    void loadNovoBack('cases');
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <WideRoom />
    <CrashBoundary>
      <App />
    </CrashBoundary>
    {/* versão 2.10: o jogo é deitado; em pé no celular, o aviso pede para girar (2.12: onde o
        sistema deixa, o botão trava a tela deitada de novo, se alguém saiu da tela cheia) */}
    <div className="rotate-hint" role="alert" aria-live="polite">
      <span className="rotate-hint-phone" aria-hidden="true" />
      <p className="rotate-hint-title">GIRE O CELULAR</p>
      <p className="rotate-hint-text">O Buxaria é jogado com a tela deitada, como uma mesa de boteco.</p>
      {canForceLandscape() && (
        <button type="button" className="rotate-hint-go" onClick={enterLandscape}>
          DEITAR A TELA
        </button>
      )}
    </div>
  </StrictMode>,
);
