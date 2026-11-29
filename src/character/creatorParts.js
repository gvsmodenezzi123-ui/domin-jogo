/**
 * Versão 4.0: o que o provador oferece, aba por aba. Cada aba tem as suas partes (os botões de
 * baixo do título); cada parte mostra amostras desenhadas com o próprio personagem (`tiles`, com o
 * recorte `crop`; `side` vira o espelho de lado), interruptores (`toggles`, com o recorte `preview`
 * do espelho ao lado quando não há amostras) e as cores dela (`colors`: [campo, nome, paleta,
 * pode ficar sem]).
 */

/** Os recortes das amostras: no busto de 176 × 168 e, os de `CROP_VIEW`, sentado de lado (240 × 328). */
export const CROP = {
  face: [52, 44, 124, 120],
  eyes: [54, 48, 122, 92],
  head: [28, 2, 148, 122],
  hat: [16, 0, 160, 104],
  mouth: [56, 72, 120, 124],
  beard: [42, 60, 134, 140],
  body: [4, 86, 172, 168],
  neck: [38, 92, 138, 168],
  ear: [24, 40, 152, 128],
  bust: [4, 30, 172, 168],
  chest: [40, 88, 136, 168],
  torso: [36, 100, 156, 232],
  feet: [112, 228, 212, 328],
};
/** De que vista sai o recorte: o busto de frente (sem nome aqui), sentado de lado ou só as pernas. */
export const CROP_VIEW = { torso: 'side', feet: 'legs' };

export const CATS = [
  {
    id: 'rosto',
    label: 'ROSTO',
    parts: [
      { id: 'tipo', label: 'TIPO', tiles: 'rosto', crop: 'head', colors: [['pele', 'PELE', 'pele']] },
      { id: 'idade', label: 'IDADE', tiles: 'idade', crop: 'head', colors: [['pele', 'PELE', 'pele']] },
      { id: 'queixo', label: 'QUEIXO', tiles: 'queixo', crop: 'face' },
      { id: 'nariz', label: 'NARIZ', tiles: 'nariz', crop: 'face' },
      { id: 'olhos', label: 'OLHOS', tiles: 'olhos', crop: 'eyes', colors: [['iris', 'COR DOS OLHOS', 'iris']] },
      { id: 'sobrancelha', label: 'SOBRANCELHA', tiles: 'sobrancelha', crop: 'eyes', toggles: [['grossas', 'GROSSAS']] },
      { id: 'boca', label: 'BOCA', tiles: 'sorriso', crop: 'mouth', colors: [['labios', 'BATOM', 'batom', true]] },
      { id: 'marcas', label: 'MARCAS', toggles: [['rugas', 'RUGAS'], ['cicatriz', 'CICATRIZ'], ['denteOuro', 'DENTE DE OURO']], colors: [['rubor', 'RUBOR', 'rubor', true]], preview: 'face' },
    ],
  },
  {
    id: 'cabelo',
    label: 'CABELO',
    parts: [{ id: 'corte', label: 'CORTE', tiles: 'cabelo', crop: 'head', bare: true, colors: [['cabeloCor', 'COR', 'cabelo']] }],
  },
  {
    id: 'barba',
    label: 'BARBA',
    parts: [
      { id: 'bigode', label: 'BIGODE', tiles: 'bigode', crop: 'mouth', colors: [['barbaCor', 'COR DOS PELOS', 'cabelo']] },
      { id: 'barba', label: 'BARBA', tiles: 'barba', crop: 'beard', toggles: [['porFazer', 'POR FAZER']], colors: [['barbaCor', 'COR DOS PELOS', 'cabelo']] },
    ],
  },
  {
    id: 'chapeu',
    label: 'CHAPEU',
    parts: [
      { id: 'modelo', label: 'MODELO', tiles: 'chapeu', crop: 'hat', colors: [['chapeuCor', 'COR', 'roupa']] },
      {
        id: 'cores',
        label: 'DETALHES',
        colors: [
          ['chapeuFaixa', 'FAIXA E ABA', 'roupa'],
          ['chapeuEmblema', 'EMBLEMA', 'roupa', true],
        ],
        toggles: [['bilhete', 'BILHETE NO BONE']],
        preview: 'hat',
      },
    ],
  },
  {
    id: 'roupa',
    label: 'ROUPA',
    parts: [
      {
        id: 'peca',
        label: 'PECA',
        tiles: 'roupa',
        crop: 'body',
        colors: [
          ['roupaCor', 'COR', 'roupa'],
          ['roupaGola', 'GOLA', 'roupa'],
          ['roupaDetalhe', 'DETALHES', 'roupa'],
          ['roupaCamisa', 'CAMISA', 'roupa'],
          ['calca', 'CALCA', 'roupa'],
        ],
      },
      { id: 'gravata', label: 'GRAVATA', tiles: 'gravata', crop: 'neck', colors: [['gravataCor', 'COR', 'roupa']] },
      { id: 'estampa', label: 'ESTAMPA', tiles: 'estampa', crop: 'chest', colors: [['estampaCor', 'COR', 'roupa']], toggles: [['distintivo', 'DISTINTIVO']], number: true },
    ],
  },
  {
    id: 'enfeites',
    label: 'ENFEITES',
    parts: [
      { id: 'oculos', label: 'OCULOS', tiles: 'oculos', crop: 'eyes', colors: [['oculosCor', 'ARMACAO', 'metal']] },
      { id: 'pescoco', label: 'PESCOCO', tiles: 'pescoco', crop: 'neck', colors: [['enfeiteCor', 'CACHECOL E BOA', 'roupa']] },
      { id: 'brincos', label: 'BRINCOS', tiles: 'brincos', crop: 'ear' },
      { id: 'fumo', label: 'NA BOCA', tiles: 'fumo', crop: 'mouth' },
    ],
  },
  {
    id: 'corpo',
    label: 'CORPO',
    parts: [
      { id: 'ombros', label: 'OMBROS', tiles: 'ombros', crop: 'bust' },
      { id: 'barriga', label: 'BARRIGA', tiles: 'barriga', crop: 'torso', side: true },
      { id: 'mangas', label: 'MANGAS', tiles: 'mangas', crop: 'torso', side: true },
      { id: 'pes', label: 'NOS PES', tiles: 'calcado', crop: 'feet', colors: [['sapatoCor', 'COR', 'sapato']], side: true },
    ],
  },
  {
    id: 'fundo',
    label: 'FUNDO',
    parts: [
      {
        id: 'parede',
        label: 'PAREDE',
        walls: true,
        colors: [
          ['paredeCima', 'EM CIMA', 'parede'],
          ['paredeBaixo', 'EMBAIXO', 'parede'],
        ],
      },
    ],
  },
  { id: 'elenco', label: 'ELENCO', parts: [{ id: 'elenco', label: 'DO ELENCO', cast: true }] },
];

/** Quantas amostras por página (sem rolar). */
export const PER_PAGE = 8;
