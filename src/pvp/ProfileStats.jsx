import { useSyncExternalStore } from 'react';
import { biggestNemesisOf, biggestVictimOf, favoriteTileOf, loadAccountStats, subscribeAccountStats, tileNameOf, winRateOf } from '../engine/accountStats.js';
import { getRival } from '../data/rivals.js';
import DominoTile from '../components/DominoTile.jsx';
import RivalAvatar from '../components/RivalAvatar.jsx';
import { TileSkinContext } from '../components/tileSkin.js';

const num = (n) => (n ?? 0).toLocaleString('pt-BR');

function Rival({ kicker, entry, verb }) {
  const rival = entry ? getRival(entry.id) : null;
  return (
    <div className="ops-rival">
      <span className="ops-rival-pic" aria-hidden="true">
        {rival ? <RivalAvatar rival={rival} mood={verb === 'win' ? 'hurt' : 'smug'} size={34} smoke={false} /> : <span className="op-secret ops-none">?</span>}
      </span>
      <span className="min-w-0">
        <span className="ops-k font-pixel">{kicker}</span>
        <span className="ops-rival-name">{rival ? `${rival.name} · ${num(entry.count)}×` : 'Ninguém ainda'}</span>
      </span>
    </div>
  );
}

/**
 * Versão 4.0: as estatísticas da conta (o antigo Caderno de Fiado da Coleção) agora moram no
 * PERFIL, numa aba só, sem rolar: os números grandes em cima, a pedra mais jogada e os rivais.
 */
export default function ProfileStats() {
  const s = useSyncExternalStore(subscribeAccountStats, loadAccountStats, loadAccountStats);
  const rate = Math.round(winRateOf(s) * 100);
  const fav = favoriteTileOf(s);
  const cells = [
    ['VITORIAS', num(s.runsWon), 'is-win'],
    ['RUNS', num(s.runsStarted)],
    ['APROVEIT.', `${rate}%`, 'is-rate'],
    ['DERROTAS', num(s.runsLost)],
    ['GASTO', `$${num(s.totalGoldSpent)}`],
    ['TAMPINHAS', num(s.totalCapsEarned)],
    ['MÚLT. DE 5', num(s.totalMugginsClosed)],
    ['TRANCAS', num(s.totalTrancasWon)],
    ['BUCHAS', num(s.totalBuchasPlayed)],
  ];
  return (
    <div className="ops" aria-label="Estatísticas da conta">
      <div className="ops-grid">
        {cells.map(([label, value, tone]) => (
          <div key={label} className={`ops-cell ${tone ?? ''}`}>
            <b className="font-pixel">{value}</b>
            <span className="font-pixel">{label}</span>
          </div>
        ))}
      </div>
      <div className="ops-row">
        <div className="ops-fav">
          <span className="ops-k font-pixel">PEÇA MAIS JOGADA</span>
          {fav ? (
            <span className="ops-fav-body">
              <TileSkinContext.Provider value="bone">
                <DominoTile values={[fav.b, fav.a]} unit={12} depth={2} orientation="horizontal" still />
              </TileSkinContext.Provider>
              <span className="ops-rival-name">
                {tileNameOf(fav.a, fav.b)} · {num(fav.count)}×
              </span>
            </span>
          ) : (
            <span className="ops-rival-name">Nenhuma ainda</span>
          )}
        </div>
        <Rival kicker="MAIOR VITIMA" entry={biggestVictimOf(s)} verb="win" />
        <Rival kicker="PEDRA NO SAPATO" entry={biggestNemesisOf(s)} verb="loss" />
      </div>
    </div>
  );
}
