/**
 * Meta-progressão (Patch 0.8.0): o que fica de uma run para a outra.
 *
 *   Tampinhas Douradas  moeda permanente. Patch 0.9.6: só 1 por run, e só vencendo (zerar a
 *                       campanha, ou vencer O Dono da Noite); mesa, chefe e desafio não dão mais
 *   A Conta do Boteco   4 melhorias permanentes, compradas com tampinhas na lousa do
 *                       fim de cada run (RunEndBoard.jsx). Patch 0.9.6: 1 tampinha cada; o
 *                       Bolso Fundo (o 5º espaço de talismã) custa 2
 *   Desafios            regras extremas liberadas por metas (ChallengesModal.jsx)
 *
 * O estado gravado no aparelho fica em engine/meta.js.
 */

/** Tampinhas por run vencida (perder não dá nenhuma). */
export const CAPS_PER_RUN_WON = 1;

export const UPGRADES = Object.freeze({
  copoAmericano: Object.freeze({
    id: 'copoAmericano',
    name: 'Copo Americano',
    cost: 1,
    description: 'Toda run começa com +$2 no bolso.',
    startCoins: 2,
  }),
  valtinho: Object.freeze({
    id: 'valtinho',
    name: 'Amizade com o Valtinho',
    cost: 1,
    description: 'O 1º reembaralhar de cada Loja do Valtinho é de graça.',
    firstRerollFree: true,
  }),
  fiado: Object.freeze({
    id: 'fiado',
    name: 'Fiado de Rua',
    cost: 1,
    description: 'O 1º passe voluntário da run sai de graça.',
    freePass: true,
  }),
  bolsoFundo: Object.freeze({
    id: 'bolsoFundo',
    name: 'Bolso Fundo',
    cost: 2,
    description: '1 espaço a mais de talismã na hotbar, em toda run.',
    extraSlots: 1,
  }),
});

export const UPGRADE_IDS = Object.freeze(Object.keys(UPGRADES));

/** Desafios: regra, meta para liberar e a moldura que ele dá ao ser concluído. */
export const CHALLENGES = Object.freeze({
  soNoOsso: Object.freeze({
    id: 'soNoOsso',
    name: 'Só no Osso',
    rule: 'Lojas e Mercados Negros fechados. Só a Maleta Clássica, sem nenhum talismã nem pedra de grife.',
    goal: 'Zere a campanha com a Maleta Clássica.',
    frame: 'osso',
    frameName: 'Moldura de Osso',
    maleta: 'classica',
  }),
  mesaBebada: Object.freeze({
    id: 'mesaBebada',
    name: 'Mesa Bêbada',
    rule: 'A cada 3 turnos os números das duas pontas da mesa mudam ao acaso.',
    goal: 'Zere a campanha com a Maleta do Bicheiro.',
    frame: 'bebada',
    frameName: 'Moldura Bêbada',
    maleta: null,
  }),
  tudoOuNada: Object.freeze({
    id: 'tudoOuNada',
    name: 'Tudo ou Nada',
    rule: 'Você e os rivais começam toda mesa com 1 coração. Perdeu uma batida ou uma tranca, perdeu a mesa.',
    goal: 'Zere a campanha nas Peças Pretas.',
    frame: 'sangue',
    frameName: 'Moldura de Sangue',
    maleta: null,
  }),
  // versão 4.0: cinco desafios novos. Três dão pedras animadas (a pedra do perfil, `skin`); dois
  // dão molduras de retrato (`portrait`). Não têm moldura de mão.
  semDorme: Object.freeze({
    id: 'semDorme',
    name: 'Sem Dorme',
    rule: 'O dorme fica fechado a campanha inteira: ninguém compra. Travou, passa a vez.',
    goal: 'Zere a campanha.',
    reward: 'pedra',
    skin: 'brasa',
    rewardName: 'Pedra de Brasa',
    maleta: null,
  }),
  luaCheia: Object.freeze({
    id: 'luaCheia',
    name: 'Lua Cheia',
    rule: 'Batida de bucha fere em dobro (a sua e a dos rivais), e os rivais sentam com 1 coração a mais.',
    goal: 'Zere a campanha nas Peças Prateadas.',
    reward: 'pedra',
    skin: 'lua',
    rewardName: 'Pedra de Lua',
    maleta: null,
  }),
  mareAlta: Object.freeze({
    id: 'mareAlta',
    name: 'Maré Alta',
    rule: 'A cada 5 vezes na mesa a maré sobe: todo mundo pega uma pedra do dorme.',
    goal: 'Zere a campanha com a Maleta Seca.',
    reward: 'pedra',
    skin: 'rio',
    rewardName: 'Pedra de Rio',
    maleta: null,
  }),
  leilao: Object.freeze({
    id: 'leilao',
    name: 'Leilão do Bicho',
    rule: 'A loja e o Mercado Negro cobram o dobro, mas cada chefe vencido paga o triplo.',
    goal: 'Vença O Dono da Noite.',
    reward: 'retrato',
    portrait: 204,
    rewardName: 'Moldura do Leilão',
    maleta: null,
  }),
  madrugada: Object.freeze({
    id: 'madrugada',
    name: 'Madrugada Sem Fim',
    rule: 'A madrugada não acaba: os rivais comuns sentam com 1 coração a mais e você só recupera 1 coração por mesa (o chefe cura tudo).',
    goal: 'Conclua o desafio Tudo ou Nada.',
    reward: 'retrato',
    portrait: 205,
    rewardName: 'Moldura da Lua',
    maleta: null,
  }),
});

export const CHALLENGE_IDS = Object.freeze(Object.keys(CHALLENGES));
export const challengeOf = (id) => CHALLENGES[id] ?? null;

/** A cada quantos turnos a Mesa Bêbada mexe nas pontas. */
export const DRUNK_EVERY = 3;
