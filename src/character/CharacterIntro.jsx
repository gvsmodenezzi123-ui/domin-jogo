/**
 * Versão 4.0: a primeira vez no Buxaria. O Tio Zé recebe a cara nova no salão ("aqui ninguém senta
 * na mesa sem ter a sua cara"), a cortina de veludo fecha e abre no provador (o criador de
 * personagem, sem como pular) e, no PRONTO, sai a carteirinha de sócio: o retrato, o apelido
 * escrito à mão, a assinatura do Tio Zé e o carimbo de APROVADO. Só depois disso o menu aparece.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import LandStage from '../components/LandStage.jsx';
import RivalAvatar from '../components/RivalAvatar.jsx';
import RivalBust from '../components/RivalBust.jsx';
import LampRig from '../components/LampRig.jsx';
import { TITLE_GEO, TITLE_H, TITLE_PAD, TITLE_W } from '../components/art/landTitle.js';
import { useNovoBack } from '../components/novo/useNovoBack.js';
import { sound } from '../engine/audioSynth.js';
import CharacterCreator from './CharacterCreator.jsx';
import { registerChar } from './charRender.js';
import { decodeChar, encodeChar, randomChar } from './charModel.js';
import { preloadCreator } from './creatorPreload.js';
import { saveMyChar } from './saveChar.js';
import { PROV_PAD, paintProvadorBack } from './provadorBack.js';

const LINES = ['Ô, cara nova no pedaço!', 'Aqui no Buxaria ninguém senta na mesa sem ter a sua cara.', 'Passa ali no provador e se ajeita. O espelho não mente.'];
const ME_KEY = 'buxaria:pvp:me';

function loadNick() {
  try {
    return JSON.parse(window.localStorage.getItem(ME_KEY) ?? 'null')?.name ?? '';
  } catch {
    return '';
  }
}
function saveNick(name) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(ME_KEY) ?? 'null');
    const id = saved?.id ?? `j-${Math.floor(Math.random() * 36 ** 8).toString(36)}${Math.floor(Math.random() * 36 ** 4).toString(36)}`;
    window.localStorage.setItem(ME_KEY, JSON.stringify({ id, name }));
  } catch {
    /* sem storage */
  }
}

/** O texto aparecendo letra a letra (com o bipe da voz). Texto novo começa do zero. */
function useTyped(text, speed = 34) {
  const [typed, setTyped] = useState({ text, n: 0 });
  const n = typed.text === text ? typed.n : 0;
  useEffect(() => {
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      setTyped((o) => (o.text === text && o.n >= i ? o : { text, n: i }));
      if (i % 3 === 0) sound.playVoiceBlip?.('tioZe');
      if (i >= text.length) clearInterval(t);
    }, speed);
    return () => clearInterval(t);
  }, [text, speed]);
  return { shown: text.slice(0, n), done: n >= text.length, finish: () => setTyped({ text, n: text.length }) };
}

/** O Tio Zé no salão (a mesma cena da tela inicial, sem o menu), falando. */
function Welcome({ onNext }) {
  const [line, setLine] = useState(0);
  const typed = useTyped(LINES[line]);
  const back = useNovoBack('title');
  const front = useNovoBack('titleFront');
  const next = () => {
    sound.init();
    if (!typed.done) {
      typed.finish();
      return;
    }
    sound.playClick();
    if (line + 1 < LINES.length) setLine(line + 1);
    else onNext();
  };
  return (
    <button type="button" className="intro-welcome title-land is-novo" onClick={next} aria-label="Continuar">
      <LandStage image={back} pad={TITLE_PAD} bleed="#060508" role="presentation">
        <span aria-hidden="true" className="tl-rain" />
        <div className="tl-rival" aria-hidden="true" style={{ height: TITLE_GEO.rail * 2 }}>
          <div className="tl-rival-bust">
            <div className="seat-breath">
              <RivalBust rival={{ art: 'tioZe', name: 'Tio Zé' }} mood={line === 1 ? 'smug' : 'idle'} talking={!typed.done} />
            </div>
          </div>
        </div>
        {front && <div className="tl-front tl-front-vol" aria-hidden="true" style={{ left: -TITLE_PAD.x * 2, top: -TITLE_PAD.y * 2, width: (TITLE_W + TITLE_PAD.x * 2) * 2, height: (TITLE_H + TITLE_PAD.y * 2) * 2, backgroundImage: `url(${front})` }} />}
        <div className="tl-lamp" aria-hidden="true" style={{ left: TITLE_GEO.cx * 2 }}>
          <LampRig part="light" lamp={64} cord={126} beamWidth={300} />
          <LampRig part="body" lamp={64} cord={126} beamWidth={300} />
        </div>
        <span className="intro-shade" aria-hidden="true" />
        <div className="intro-balloon">
          <p className="intro-name font-pixel">TIO ZÉ</p>
          <p className="intro-text font-term">{typed.shown}</p>
          <span className={`intro-more font-pixel ${typed.done ? 'is-on' : ''}`}>{line + 1 < LINES.length ? 'TOQUE ▶' : 'IR AO PROVADOR ▶'}</span>
        </div>
      </LandStage>
    </button>
  );
}

/** A carteirinha de sócio: o retrato, o apelido e o carimbo. */
function MemberCard({ code, onDone }) {
  // o retrato é o do jogo (o mesmo do perfil): a chave do seu personagem no elenco
  const key = useMemo(() => registerChar(code), [code]);
  const [name, setName] = useState(loadNick);
  const [stamped, setStamped] = useState(false);
  useEffect(() => {
    sound.playPageTurn?.();
  }, []);
  const number = useMemo(() => {
    let h = 7;
    for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return String(1000 + (h % 9000));
  }, [code]);
  const [today] = useState(() => new Date().toLocaleDateString('pt-BR'));
  const clean = name.trim();
  const stamp = () => {
    if (!clean || stamped) return;
    saveNick(clean.slice(0, 14));
    setStamped(true);
    sound.playStampSlam?.();
    setTimeout(() => sound.playGoldTinkle?.(), 380);
  };
  return (
    <div className="intro-card-wrap" role="dialog" aria-modal="true" aria-labelledby="card-title">
      <LandStage paint={paintProvadorBack} cacheKey="provador-fundo" pad={PROV_PAD} bleed="#1e060c" role="presentation">
        <span className="intro-dim" aria-hidden="true" />
        <div className={`intro-card ${stamped ? 'is-stamped' : ''}`}>
          <header className="intro-card-head">
            <span className="font-pixel">BUXARIA</span>
            <small id="card-title" className="font-pixel">
              CARTEIRINHA DE SOCIO
            </small>
          </header>
          <div className="intro-card-body">
            <span className="intro-card-pic">
              <RivalAvatar rival={{ art: key, name: name || 'Você' }} size={128} smoke={false} />
            </span>
            <div className="intro-card-fields">
              <label className="intro-field">
                <span className="font-pixel">APELIDO</span>
                <input
                  className="intro-input font-term"
                  type="text"
                  value={name}
                  maxLength={14}
                  disabled={stamped}
                  placeholder="Como te chamam?"
                  autoComplete="nickname"
                  spellCheck={false}
                  onChange={(e) => setName(e.target.value.slice(0, 14))}
                  onKeyDown={(e) => e.key === 'Enter' && stamp()}
                />
              </label>
              <p className="intro-field">
                <span className="font-pixel">SOCIO N.</span>
                <b className="font-term">{number}</b>
              </p>
              <p className="intro-field">
                <span className="font-pixel">DESDE</span>
                <b className="font-term">{today}</b>
              </p>
              <p className="intro-sign font-term">
                <svg viewBox="0 0 180 30" aria-hidden="true">
                  <path d="M6 22c6-12 14-18 16-12s-8 14-4 14 10-12 14-12-4 10 0 10 8-8 12-8l-10 12h14c8 0 9-9 15-9s0 8 6 8 10-10 16-10-2 9 4 9 9-7 14-7c6 0 2 6 8 6s12-6 20-6c10 0 6 4 18 0M120 6l6-3" />
                </svg>
                assinatura do Tio Zé
              </p>
            </div>
          </div>
          <span className="intro-stamp font-pixel" aria-hidden={!stamped}>
            APROVADO
          </span>
        </div>
        <div className="intro-card-acts">
          {!stamped ? (
            <button type="button" className="prov-plank is-done font-pixel" disabled={!clean} onClick={stamp}>
              CARIMBAR
            </button>
          ) : (
            <button type="button" className="prov-plank is-done font-pixel" onClick={() => (sound.playClick(), onDone())}>
              ENTRAR NO BOTECO ▶
            </button>
          )}
        </div>
      </LandStage>
    </div>
  );
}

/** Quanto a cortina leva para fechar e para abrir (ms; a mesma conta do CSS). */
const CURTAIN_IN = 650;
const CURTAIN_OUT = 1100;
const calm = () => {
  try {
    return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
};

/** Versão 4.1: a barra curta do provador, enquanto as últimas peças terminam de chegar. */
function Arrumando({ pre, onReady }) {
  const [p, setP] = useState(() => pre.progress());
  useEffect(() => {
    let live = true;
    // (no máximo uns segundos: o que faltar continua chegando com o provador aberto)
    const give = setTimeout(() => live && onReady(), 12000);
    pre.ready.then(() => live && onReady());
    const t = setInterval(() => setP(pre.progress()), 120);
    return () => {
      live = false;
      clearTimeout(give);
      clearInterval(t);
    };
  }, [pre, onReady]);
  return (
    <div className="intro-loading font-pixel" role="status" aria-live="polite">
      <span className="intro-loading-label">ARRUMANDO O VESTIÁRIO...</span>
      <span className="intro-loading-bar">
        <span className="intro-loading-fill" style={{ width: `${Math.round(p * 100)}%` }} />
      </span>
    </div>
  );
}

export default function CharacterIntro({ onDone }) {
  const [phase, setPhase] = useState('welcome');
  // versão 4.1: o personagem sorteado do provador sai já aqui, e as peças dele vão sendo desenhadas
  // enquanto o Tio Zé conversa (ao entrar no vestiário, tudo já está carregado)
  const [first] = useState(() => encodeChar(randomChar()));
  const [pre] = useState(() => preloadCreator(decodeChar(first)));
  const [loaded, setLoaded] = useState(false);
  const onLoaded = useCallback(() => setLoaded(true), []);
  const [made, setMade] = useState(null);
  const [curtain, setCurtain] = useState(null);
  const tap = () => {
    sound.init();
    sound.playClick();
  };
  // a cortina de veludo fecha no salão e abre no provador
  const toCreator = () => {
    if (curtain) return;
    if (calm()) {
      sound.playLightOn?.();
      setPhase('creator');
      return;
    }
    sound.playSilkFan?.();
    setCurtain('closing');
    setTimeout(() => {
      setPhase('creator');
      setCurtain('opening');
      sound.playLightOn?.();
    }, CURTAIN_IN + 180);
    setTimeout(() => setCurtain(null), CURTAIN_IN + 180 + CURTAIN_OUT);
  };
  return (
    <div className="intro-root">
      {phase === 'welcome' && <Welcome onNext={toCreator} />}
      {phase === 'creator' && !loaded && <Arrumando pre={pre} onReady={onLoaded} />}
      {phase === 'creator' && loaded && (
        <CharacterCreator
          firstTime
          initial={first}
          onTap={tap}
          onDone={(code, front) => {
            saveMyChar(code, front);
            setMade({ code, front });
            setPhase('card');
          }}
        />
      )}
      {phase === 'card' && made && <MemberCard code={made.code} onDone={onDone} />}
      {curtain && (
        <div className={`intro-curtains is-${curtain}`} aria-hidden="true">
          <span className="intro-curtain is-l" />
          <span className="intro-curtain is-r" />
          <span className="intro-valance" />
          <span className="intro-curtain-sign font-pixel">O PROVADOR</span>
        </div>
      )}
    </div>
  );
}
