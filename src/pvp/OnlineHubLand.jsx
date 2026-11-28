import { useState } from 'react';
import DominoKey from '../components/DominoKey.jsx';
import LandStage from '../components/LandStage.jsx';
import { STREET_PAD, paintStreetBack } from '../components/art/landStreet.js';
import { MODE_ART_PX } from '../components/art/onlinePx.js';
import { describeRoom } from '../data/pvpRoom.js';
import { BET_TABLES, canAffordBet, betTableOf } from '../engine/onlineProgression.js';
import { loadCollection } from '../engine/progress.js';
import { TABLE_PREFIX } from '../table/tableProtocol.js';
import NetBadge from './NetBadge.jsx';
import { OnlineAvatar } from './OnlineAvatar.jsx';
import { npcFace } from './onlineProfile.js';
import { ROOM_LENGTH, ROOM_PREFIX, formatRoomId } from './protocol.js';

/** Os dois cartazes do muro: o que cada modo é, em duas linhas. */
const MODES = [
  {
    id: 'duelo',
    kicker: '1 CONTRA 1',
    title: 'DUELO',
    text: 'Monte a maleta na loja e encare outro jogador.',
    tags: 'LOJA · TALISMÃS · MALETAS',
  },
  {
    id: 'roda',
    kicker: 'DE 2 A 5 NA MESA',
    title: 'RODA',
    text: 'Dominó clássico, sem talismã. Bots completam a mesa.',
    tags: 'CLÁSSICO · DUPLAS · TENTOS',
  },
];

/** Um cartaz de lambe-lambe colado no muro: tocar escolhe o modo. */
function ModePoster({ mode, on, disabled, onPick }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      aria-label={`${mode.title}: ${mode.kicker}. ${mode.text}`}
      disabled={disabled}
      className={`oh-poster is-${mode.id} ${on ? 'is-on' : ''}`}
      onClick={onPick}
    >
      <i className="oh-pin is-l" aria-hidden="true" />
      <i className="oh-pin is-r" aria-hidden="true" />
      <span className="oh-poster-kicker">{mode.kicker}</span>
      <span className="oh-poster-title">{mode.title}</span>
      <img className="oh-poster-art" src={MODE_ART_PX[mode.id]} alt="" width={184} height={112} draggable={false} />
      <span className="oh-poster-text">{mode.text}</span>
      <span className="oh-poster-tags">{mode.tags}</span>
      {on && (
        <span className="oh-stamp" aria-hidden="true">
          ESCOLHIDO
        </span>
      )}
    </button>
  );
}

/** O campo do código na ardósia ("MESA-" ou "RODA-" e os cinco números). */
function CodeInput({ prefix, value, onChange, ok, go, label }) {
  return (
    <label className="oh-code">
      <span className="oh-code-prefix" aria-hidden="true">
        {prefix}
      </span>
      <input
        className="oh-code-input"
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="_____"
        maxLength={ROOM_LENGTH + prefix.length}
        aria-label={label}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && ok) go();
        }}
      />
    </label>
  );
}

/** A aposta em fichas de giz na ardósia (a que passa do saldo fica apagada). */
function ChalkBets({ bet, coins, onBet }) {
  const t = betTableOf(bet);
  return (
    <div className="oh-bets" role="group" aria-label="Aposta da mesa">
      <div className="oh-bets-row" role="radiogroup" aria-label="Aposta">
        {BET_TABLES.map((b) => {
          const ok = canAffordBet(coins, b.amount);
          return (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={bet === b.amount}
              aria-label={`${b.name}: ${b.amount === 0 ? 'sem aposta, a vitória vale 10 moedas' : `${b.amount} moedas`}, experiência ×${b.xp}${ok ? '' : ' (saldo insuficiente)'}`}
              disabled={!ok}
              className={`oh-chip is-${b.id} ${bet === b.amount ? 'is-on' : ''}`}
              onClick={() => onBet(b.amount)}
            >
              <i className="oh-chip-art" aria-hidden="true" />
              <b>${b.amount}</b>
            </button>
          );
        })}
      </div>
      <p className="oh-bets-note">
        {t.amount === 0 ? 'AMISTOSA · GANHA +10' : `${t.name.replace('MESA ', '')} · ${t.amount} DE CADA`} · XP ×{t.xp.toFixed(1).replace('.', ',')}
      </p>
    </div>
  );
}

/**
 * Versão 2.51: a mesa online deitada, refeita. A calçada do Bar do Tio Zé: no muro, os dois
 * cartazes dos modos (o escolhido fica na luz do poste); embaixo, a sua carteirinha (o retrato
 * com a moldura, o apelido e o PERFIL); no cavalete, tudo o que se faz com o modo escolhido (a
 * aposta, abrir a mesa, o código para entrar, o treino); e a barra de XP no canto.
 */
export default function OnlineHubLand({
  back,
  snap,
  code,
  mode,
  onMode,
  name,
  onName,
  profile,
  onProfile,
  onShop,
  bet,
  onBet,
  direct,
  siteUrl,
  error,
  saved,
  typed,
  onTyped,
  typedTable,
  onTypedTable,
  onCreateDuel,
  onCreateTable,
  onJoin,
  onJoinTable,
  onRejoin,
  onPractice,
  onCancel,
  onBack,
  onCopy,
  copied,
  onTap,
}) {
  const busy = Boolean(snap);
  const hosting = snap?.role === 'host';
  const nameOk = name.trim().length > 0;
  const roda = mode === 'roda';
  const joinOk = typed.length === ROOM_LENGTH && nameOk;
  const joinTableOk = typedTable.length === ROOM_LENGTH && nameOk;
  const face = npcFace(profile.selectedNpcId);
  const tap = (fn) => () => {
    onTap?.();
    fn?.();
  };

  let board;
  if (busy) {
    board = (
      <div className="oh-wait" role="group" aria-label={hosting ? 'Sua mesa' : 'Entrando na mesa'}>
        <p className="oh-board-head">{hosting ? 'O ID DA SUA MESA' : 'ENTRANDO NA MESA'}</p>
        <p className="oh-room-id">{formatRoomId(code)}</p>
        {!error && (
          <p className="oh-status">
            {hosting ? (snap.link === 'connecting' ? 'Abrindo a mesa' : 'Esperando o oponente sentar') : 'Puxando a cadeira'}
            <span className="thinking-dots" aria-hidden="true" />
          </p>
        )}
        {hosting && snap.room && <p className="oh-rules">{describeRoom(snap.room)}</p>}
        {error && (
          <p className="oh-error" role="alert">
            {error}
          </p>
        )}
        {hosting && !error && <DominoKey label={copied ? 'COPIADO!' : 'COPIAR LINK/ID'} pips={4} tone="ivory" w={236} h={44} className="oh-main" onClick={onCopy} />}
        {hosting && !error && <p className="oh-hint">Mande o ID para quem vai jogar: ele toca em PUXAR CADEIRA e digita.</p>}
        <button type="button" className="oh-link" onClick={onCancel}>
          {error ? 'TENTAR DE NOVO' : 'CANCELAR'}
        </button>
      </div>
    );
  } else if (!direct) {
    board = (
      <div className="oh-wait" role="alert">
        <p className="oh-board-head">{roda ? 'RODA CLÁSSICA' : 'DUELO 1×1'}</p>
        <p className="oh-hint">Esta página não deixa fazer conexão direta entre aparelhos (WebRTC): a mesa online abre no site ou no app.</p>
        <a className="oh-site" href={siteUrl} target="_blank" rel="noopener noreferrer">
          {siteUrl.replace(/^https:\/\//, '').replace(/\/$/, '')}
        </a>
        {roda && (
          <button type="button" className="oh-link" onClick={tap(onPractice)}>
            TREINAR COM BOTS (SEM INTERNET)
          </button>
        )}
      </div>
    );
  } else {
    board = (
      <>
        <p className="oh-board-head">{roda ? 'RODA CLÁSSICA' : 'DUELO 1×1'}</p>
        <span className="oh-label">A APOSTA DA MESA</span>
        <ChalkBets bet={bet} coins={profile.coins} onBet={onBet} />
        <DominoKey
          label={roda ? 'ABRIR UMA RODA' : 'ABRIR UMA MESA'}
          note={roda ? 'As regras ficam no saguão' : 'Você escolhe as regras'}
          pips={6}
          tone="ivory"
          w={236}
          h={46}
          className="oh-main"
          disabled={!nameOk}
          onClick={tap(roda ? () => onCreateTable(bet) : onCreateDuel)}
        />
        {nameOk ? <p className="oh-or">ou entre com o código</p> : <p className="oh-need">Escreva o seu apelido na carteirinha.</p>}
        <div className="oh-join">
          {roda ? (
            <CodeInput prefix={TABLE_PREFIX} value={typedTable} onChange={onTypedTable} ok={joinTableOk} go={() => onJoinTable(typedTable)} label="Digite o código da roda" />
          ) : (
            <CodeInput prefix={ROOM_PREFIX} value={typed} onChange={onTyped} ok={joinOk} go={() => onJoin(typed)} label="Digite o ID da sala" />
          )}
          <DominoKey label="SENTAR" pips={3} w={100} h={36} className="oh-sit" disabled={roda ? !joinTableOk : !joinOk} onClick={() => (roda ? onJoinTable(typedTable) : onJoin(typed))} />
        </div>
        {roda ? (
          <button type="button" className="oh-link" onClick={tap(onPractice)}>
            TREINAR COM BOTS (SEM INTERNET)
          </button>
        ) : saved ? (
          <button type="button" className="oh-link" onClick={onRejoin}>
            VOLTAR PARA A {formatRoomId(saved.code)}
          </button>
        ) : (
          <p className="oh-tip">Quem vencer o duelo é O Dono da Noite.</p>
        )}
      </>
    );
  }

  return (
    <main className={`pvp-lobby-land oh ${back ? 'q-vol' : ''}`} role="main" aria-label="Mesa online">
      <LandStage paint={() => paintStreetBack()} image={back} cacheKey="land-calcada-251" pad={STREET_PAD} bleed="#07080c" label="Mesa online" role="presentation">
        <span className="bl-rain" aria-hidden="true" />
        {snap && (
          <span className="oh-net">
            <NetBadge link={snap.link} ping={snap.ping} />
          </span>
        )}

        <header className="oh-head">
          <DominoKey label={busy ? 'SAIR' : 'VOLTAR'} pips={1} w={128} h={38} className="oh-back" onClick={busy ? onCancel : onBack} />
          <h1 className="oh-title">
            MESA ONLINE
            <span>Escolha o jogo da noite</span>
          </h1>
        </header>

        <div className="oh-modes" role="radiogroup" aria-label="Tipo de mesa">
          {MODES.map((m) => (
            <ModePoster key={m.id} mode={m} on={mode === m.id} disabled={busy} onPick={tap(() => onMode(m.id))} />
          ))}
        </div>

        {/* versão 2.52: a vendinha é a porta do bar (a placa pendurada e a porta acesa) */}
        <button type="button" className="oh-door" aria-label="Entrar na vendinha: pedras e molduras" disabled={busy} onClick={onShop}>
          <span className="oh-door-sign">
            <b>VENDINHA</b>
            <small>PEDRAS · MOLDURAS</small>
          </span>
        </button>

        <section className="oh-me" aria-label="Sua carteirinha">
          <button type="button" className="oh-me-face" aria-label="Abrir o seu perfil" onClick={onProfile}>
            <OnlineAvatar face={face} frame={profile.equippedFrameLevel} size={56} badge={false} />
          </button>
          <label className="oh-me-name">
            <span className="oh-me-label">SEU APELIDO NA MESA</span>
            <input
              className="oh-me-input"
              type="text"
              value={name}
              onChange={(e) => onName(e.target.value.slice(0, 14))}
              placeholder="Como te chamam no boteco"
              maxLength={14}
              disabled={busy}
              autoComplete="nickname"
              spellCheck={false}
            />
          </label>
          <DominoKey label="PERFIL" pips={profile.level % 7} tone="ivory" w={124} h={40} className="oh-me-btn" disabled={busy} onClick={onProfile} />
        </section>

        <section className="oh-board" aria-label="Mesas da noite">
          {board}
        </section>
      </LandStage>
    </main>
  );
}

/**
 * Versão 2.51: as regras do duelo numa lousa por cima da calçada (antes ocupavam o cavalete).
 * Moedas, corações, talismãs, tempo e sala; ABRIR A MESA cria de verdade.
 */
export function DuelRules({ room, rows, choicesOf, onChange, onOpen, onClose, nameOk, onTap }) {
  const [collection] = useState(loadCollection);
  return (
    <div className="overlay-backdrop animate-overlay-in fixed inset-0 z-[70] flex items-center justify-center px-3" role="dialog" aria-modal="true" aria-labelledby="regras-title">
      <div className="oh-rules-card chalkboard">
        <h2 id="regras-title" className="font-pixel chalk-text">
          AS REGRAS DO DUELO
        </h2>
        <div className="oh-rules-rows">
          {rows.map((row) => (
            <div key={row.key} className="oh-rules-row">
              <span className="oh-rules-label">
                {row.label}
                {row.song && <span className="ol-song"> ♪ {row.song(room[row.key])}</span>}
              </span>
              <div className="ol-seg" role="radiogroup" aria-label={row.label}>
                {choicesOf(row, room[row.key], collection).map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    role={c.radio ? 'radio' : undefined}
                    aria-checked={c.radio ? room[row.key] === c.v : undefined}
                    aria-label={c.aria}
                    disabled={c.locked}
                    className={`ol-seg-btn ${c.radio && room[row.key] === c.v ? 'is-on' : ''} ${c.wide ? 'is-wide' : ''}`}
                    onClick={() => {
                      onTap?.();
                      onChange({ ...room, [row.key]: c.v });
                    }}
                  >
                    {c.text}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="oh-rules-tip">A rota: Loja → Mercado Negro → Duelo. Valem para os dois.</p>
        <div className="oh-rules-foot">
          <button type="button" className="oh-link" onClick={onClose}>
            ◂ VOLTAR
          </button>
          <DominoKey label="ABRIR A MESA" pips={6} tone="ivory" w={220} h={46} disabled={!nameOk} onClick={onOpen} />
        </div>
      </div>
    </div>
  );
}
