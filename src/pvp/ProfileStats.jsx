import { useSyncExternalStore } from 'react';
import { GOLD_EARNED_ROWS, GOLD_SPENT_ROWS, STATS_PAGES, biggestNemesisOf, biggestVictimOf, favoriteTileOf, loadAccountStats, subscribeAccountStats, tileNameOf, winRateOf } from '../engine/accountStats.js';
import { LEDGER_IN, LEDGER_LABEL, LEDGER_OUT, ledgerTotals, loadCoinLedger, subscribeCoinLedger } from '../engine/coinLedger.js';
import { loadCapsSpent, subscribeMeta } from '../engine/meta.js';
import { getRival } from '../data/rivals.js';
import DominoTile from '../components/DominoTile.jsx';
import RivalAvatar from '../components/RivalAvatar.jsx';
import { TileSkinContext } from '../components/tileSkin.js';
import { heldStakeTotal, useOnlineProfile } from './onlineProfile.js';

const num = (n) => (n ?? 0).toLocaleString('pt-BR');
/** Com o sinal na frente (+1.200 / −300 / 0). */
const signed = (n) => (n > 0 ? `+${num(n)}` : n < 0 ? `−${num(-n)}` : '0');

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

/** A carreira (a página de sempre): os números grandes, a pedra mais jogada e os rivais. */
function Career({ s }) {
  const rate = Math.round(winRateOf(s) * 100);
  const fav = favoriteTileOf(s);
  const cells = [
    ['VITÓRIAS', num(s.runsWon), 'is-win'],
    ['RUNS', num(s.runsStarted)],
    ['APROVEIT.', `${rate}%`, 'is-rate'],
    ['DERROTAS', num(s.runsLost)],
    ['$ GASTO NAS RUNS', `$${num(s.totalGoldSpent)}`],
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
        <Rival kicker="MAIOR VÍTIMA" entry={biggestVictimOf(s)} verb="win" />
        <Rival kicker="PEDRA NO SAPATO" entry={biggestNemesisOf(s)} verb="loss" />
      </div>
    </div>
  );
}

/** Um lado do livro: o título, as linhas (nome, vezes e valor) e o total. */
function Side({ title, tone, rows, total, unit = '' }) {
  return (
    <section className={`ops-side is-${tone}`} aria-label={title}>
      <h3 className="ops-k font-pixel">{title}</h3>
      <ul className="ops-lines">
        {rows.map((r) => (
          <li key={r.id} className={r.amount ? '' : 'is-zero'}>
            <span className="ops-l">{r.label}</span>
            {r.n > 0 && <span className="ops-x">{num(r.n)}×</span>}
            <b>{r.amount ? `${tone === 'in' ? '+' : '−'}${unit}${num(r.amount)}` : '—'}</b>
          </li>
        ))}
      </ul>
      <p className="ops-total">
        <span className="font-pixel">TOTAL</span>
        <b>{total ? `${tone === 'in' ? '+' : '−'}${unit}${num(total)}` : '0'}</b>
      </p>
    </section>
  );
}

/** Uma caixinha do rodapé do livro (o saldo, o que está na mesa...). */
function Sum({ label, value, tone = '' }) {
  return (
    <div className={`ops-cell ${tone}`}>
      <b className="font-pixel">{value}</b>
      <span className="font-pixel">{label}</span>
    </div>
  );
}

/**
 * Versão 4.1: o livro-caixa das MOEDAS DA CONTA: o que entrou (campanha, partida rápida, apostas
 * ganhas, troco dos repetidos, códigos) e o que saiu (baús, loja, apostas perdidas), cada coisa
 * uma vez só; embaixo o saldo, a aposta retida numa mesa que ainda não acabou e o resultado.
 */
function CoinBook() {
  const book = useSyncExternalStore(subscribeCoinLedger, loadCoinLedger, loadCoinLedger);
  const p = useOnlineProfile();
  const totals = ledgerTotals(book);
  const held = heldStakeTotal();
  const rowsOf = (dir, ids) => ids.map((id) => ({ id, label: LEDGER_LABEL[dir][id], amount: book[dir][id].amount, n: book[dir][id].n }));
  return (
    <div className="ops ops-book" aria-label="Moedas da conta">
      <div className="ops-cols">
        <Side title="ENTROU" tone="in" rows={rowsOf('in', LEDGER_IN)} total={totals.in} />
        <Side title="SAIU" tone="out" rows={rowsOf('out', LEDGER_OUT)} total={totals.out} />
      </div>
      <div className="ops-grid">
        <Sum label="SALDO AGORA" value={num(p.coins)} tone="is-rate" />
        <Sum label="NA MESA (RETIDA)" value={num(held)} />
        <Sum label="ENTROU − SAIU" value={signed(totals.net)} tone={totals.net >= 0 ? 'is-win' : 'is-loss'} />
      </div>
    </div>
  );
}

const GOLD_SPENT_LABEL = { loja: 'LOJA', mercado: 'MERCADO NEGRO', dorme: 'DORME E PASSE', eventos: 'EVENTOS DO MAPA' };
const GOLD_EARNED_LABEL = { premios: 'PRÊMIOS DAS MESAS', talismas: 'TALISMÃS E PEDRAS', tiao: 'SEU TIÃO', venda: 'VENDAS', eventos: 'EVENTOS DO MAPA' };

/**
 * Versão 4.1: o $ DAS RUNS (o dinheiro da campanha, que fica na run): de onde veio, onde foi
 * gasto e o que os rivais levaram; e as tampinhas ganhas e gastas na Conta do Boteco. O gasto de
 * antes da 4.1 (sem a origem anotada) aparece numa linha só, para o total bater com a carreira.
 */
function RunGold({ s }) {
  const capsSpent = useSyncExternalStore(subscribeMeta, loadCapsSpent, loadCapsSpent);
  const spent = GOLD_SPENT_ROWS.map((id) => ({ id, label: GOLD_SPENT_LABEL[id], amount: s.goldSpentBy[id] ?? 0 }));
  const before = Math.max(0, s.totalGoldSpent - spent.reduce((a, r) => a + r.amount, 0));
  if (before > 0) spent.push({ id: 'antes', label: 'ANTES DA 4.1', amount: before });
  const earned = [
    { id: 'premios', label: GOLD_EARNED_LABEL.premios, amount: s.goldEarnedBy.premios ?? 0 },
    { id: 'cinco', label: 'MÚLTIPLOS DE 5', amount: s.totalMugginsEarnings, n: s.totalMugginsClosed },
    ...GOLD_EARNED_ROWS.filter((id) => id !== 'premios').map((id) => ({ id, label: GOLD_EARNED_LABEL[id], amount: s.goldEarnedBy[id] ?? 0 })),
  ];
  return (
    <div className="ops ops-book" aria-label="O dinheiro das runs">
      <div className="ops-cols">
        <Side title="GANHOU NAS RUNS" tone="in" rows={earned} total={earned.reduce((a, r) => a + r.amount, 0)} unit="$" />
        <Side title="GASTOU NAS RUNS" tone="out" rows={spent} total={s.totalGoldSpent} unit="$" />
      </div>
      <div className="ops-grid">
        <Sum label="LEVADO PELOS RIVAIS" value={`$${num(s.totalGoldTaken)}`} tone="is-loss" />
        <Sum label="TAMPINHAS GANHAS" value={num(s.totalCapsEarned)} tone="is-rate" />
        <Sum label="TAMPINHAS GASTAS" value={num(capsSpent)} />
      </div>
    </div>
  );
}

/**
 * Versão 4.0: as estatísticas da conta (o antigo Caderno de Fiado da Coleção) agora moram no
 * PERFIL, numa aba só, sem rolar. Versão 4.1: em três páginas (as setas no rodapé do perfil): a
 * CARREIRA, as MOEDAS DA CONTA (o livro-caixa) e o $ DAS RUNS.
 */
export default function ProfileStats({ page = 0 }) {
  const s = useSyncExternalStore(subscribeAccountStats, loadAccountStats, loadAccountStats);
  const id = STATS_PAGES[page]?.id ?? 'carreira';
  if (id === 'moedas') return <CoinBook />;
  if (id === 'runs') return <RunGold s={s} />;
  return <Career s={s} />;
}
