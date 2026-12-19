import CoinCount from './CoinCount.jsx';
import DominoKey from './DominoKey.jsx';
import LandStage from './LandStage.jsx';
import PixelCanvas from './PixelCanvas.jsx';
import RivalBust from './RivalBust.jsx';
import RunEndBoard from './RunEndBoard.jsx';
import RunSummaryBoard from './RunSummaryBoard.jsx';
import { END_H, END_PAD, END_W, paintEndBack, paintEndFront } from './art/landEnd.js';
import { useNovo } from './useVisual.js';
import { useNovoBack } from './novo/useNovoBack.js';

/** Versão 2.50: onde a faixa da frente em volume começa (o tampo do balcãozinho, em unidades). */
const FRONT_TOP = 246;

/**
 * Versão 2.11: o fim da run deitado, desenhado para o palco 16:9 (nada esticado, nada de
 * páginas: cabe tudo de uma vez). À esquerda, como acabou: quem te nocauteou rindo atrás do
 * balcão (ou o último chefe nocauteado, com o carimbo de K.O. e o prêmio), e as pedras de
 * TENTAR NOVAMENTE e MENU; no meio, a lousa da tentativa (RunSummaryBoard); à direita, a Conta
 * do Boteco no quadro de letras (RunEndBoard), com as melhorias para comprar ali mesmo.
 */
export default function RunEndLand({ state, rival, won, kicker, title, howItEnded, challengeLine, prizeShown, onRetry, onMenu, onEndless = null }) {
  // versão 2.50: no visual novo, a sala em volume (a de quem ganhou esquenta por cima, no CSS)
  const novo = useNovo();
  const back = useNovoBack(novo ? 'end' : null);
  const front = useNovoBack(novo ? 'endFront' : null);
  const vol = Boolean(back && front);
  return (
    <LandStage
      paint={() => paintEndBack(won)}
      image={vol ? back : null}
      cacheKey={`land-fim-${won ? 'ganhou' : 'perdeu'}`}
      pad={END_PAD}
      bleed="#060508"
      className={`run-end-land ${won ? 'is-won' : 'is-lost'} ${vol ? 'q-vol' : ''} animate-overlay-in`}
      label={won ? 'Run vencida' : 'Fim da run'}
      role="dialog"
    >
      <div className="rel-bust" aria-hidden="true">
        <div className={won ? 'rel-ko' : 'seat-breath'}>
          <RivalBust rival={rival} mood={won ? 'hurt' : 'smug'} />
        </div>
        {won && <span className="rel-stamp">K.O.</span>}
      </div>
      {vol ? (
        <div className="rel-front rel-front-vol" style={{ left: -END_PAD.x * 2, top: FRONT_TOP, width: END_W * 2 + END_PAD.x * 4, bottom: -END_PAD.y * 2, backgroundImage: `url(${front})` }} aria-hidden="true" />
      ) : (
        <PixelCanvas
          cacheKey={`land-fim-balcao-${won ? 'ganhou' : 'perdeu'}`}
          paint={() => paintEndFront(won)}
          w={END_W + END_PAD.x * 2}
          h={END_H + END_PAD.y * 2}
          scale={2}
          className="rel-front"
          style={{ left: -END_PAD.x * 2, top: -END_PAD.y * 2 }}
        />
      )}

      <header className="rel-head">
        <p className="rel-kicker">{kicker}</p>
        {title && (
          <h2 id="round-title" className="rel-title">
            {title}
          </h2>
        )}
        <p className="rel-how">{howItEnded}</p>
        {challengeLine && <p className="rel-challenge">{challengeLine}</p>}
      </header>

      <div className="rel-keys">
        {won && (
          <p className="rel-prize">
            <span>PRÊMIO FINAL</span>
            <CoinCount value={`${prizeShown}`} className="chalk-coins" size={18} />
          </p>
        )}
        {/* versão 1.0.2: zerou: dá para seguir no modo infinito com a mesma run */}
        {onEndless && <DominoKey label="MODO INFINITO" pips={6} tone="ivory" w={272} h={48} className="rel-endless" onClick={onEndless} />}
        <DominoKey label="TENTAR NOVAMENTE" pips={onEndless ? 3 : 6} tone={onEndless ? undefined : 'ivory'} w={272} h={onEndless ? 40 : 52} className="rel-retry" onClick={onRetry} />
        <DominoKey label="MENU" pips={0} w={272} h={40} className="rel-menu" onClick={onMenu} />
      </div>

      <div className="rel-slate">
        {/* perdeu: o título do fim ("NOCAUTEADO POR ...") é o da lousa */}
        <RunSummaryBoard state={state} won={won} rivalName={rival.name} titleId={won ? 'slate-title' : 'round-title'} />
      </div>
      <div className="rel-tab">
        <RunEndBoard runCaps={state.stats.caps ?? 0} />
      </div>
    </LandStage>
  );
}
