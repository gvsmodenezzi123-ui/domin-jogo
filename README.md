# Buxaria — Versão 1.0

Duelo 1x1 tático de **dominó roguelike** numa campanha de 18 rivais, em dark pixel art
(clima Inscryption / Buckshot Roulette). Roda como PWA (tela vertical de celular) e como app
Android (Capacitor), com a build de produção em App Bundle para a Google Play.

## Rodando

```bash
npm install
npm run dev       # servidor local (abre na rede, dá pra testar no celular)
npm test          # testes do motor, da IA, do layout e das relíquias (centenas de duelos simulados)
npm run lint
npm run build     # gera dist/ (base relativa: funciona na raiz ou em subpasta)
npm run preview   # serve o build, com service worker ativo
npm run icons     # regenera ícones e splash screens em public/
```

No iPhone: abra no Safari → Compartilhar → **Adicionar à Tela de Início**.
O app abre em tela cheia, com barra de status translúcida e sem zoom.

## Publicar (para testar como PWA)

O PWA precisa de HTTPS. Duas opções:

**GitHub Pages** (repo público, ou conta com plano pago se o repo for privado)
1. O workflow `.github/workflows/deploy-pages.yml` roda a cada push em `main` (e nesta branch do patch):
   lint → testes → build → publica `dist/` na branch `gh-pages`.
2. Uma vez só: Settings → Pages → Build and deployment → Source: **Deploy from a branch** →
   `gh-pages` / `(root)` → Save.
3. Endereço: `https://<usuário>.github.io/domin-jogo/`

**Vercel ou Netlify** (grátis também para repo privado)
- Importe o repositório pelo site deles (login com GitHub) e escolha a branch.
- O Vite é detectado sozinho: build `npm run build`, pasta `dist`.

## APK Android

O workflow `.github/workflows/android-apk.yml` roda a cada push em `main` e nesta branch.
Ele gera o APK do jogo com o Capacitor, que embrulha o build do jogo num app:
`buxaria-X.Y.Z-jogo.apk`, **Buxaria** (`com.buxaria.domino`).

- **Sem painel DEV (versão 1.0):** o APK é gerado com `VITE_DEV_PANEL=off` (os 3 toques não
  fazem nada). O painel DEV fica só no site, escondido até os 3 toques e o código.
- **Onde baixar:** na página de download (`/baixar/`, link fixo da release `apk-atual`), na
  Release "Buxaria X.Y.Z (APK, build N)" do repositório, ou nos artefatos da aba Actions.
- **Como o app se comporta:** instala ao lado do app da Play (`com.buxaria.game`). O jogo vai
  inteiro dentro do APK (abre offline, sem service worker), em tela cheia e **sempre deitado**
  (`sensorLandscape` no manifesto e a própria tela pede a horizontal ao abrir). O botão voltar
  do Android manda o jogo para o fundo sem fechar a partida.
- **Novidades no site:** toda atualização ganha uma entrada no topo de
  `public/baixar/novidades.json` (versão, título, data e itens); a página de download mostra a
  mais nova aberta e as antigas fechadas. Um teste exige que a primeira entrada seja a versão do
  `package.json`.
- **Assinatura:** sempre a chave fixa e pública de `android-extras/debug.keystore`, a mesma em
  todo build: o APK novo instala por cima do antigo e o progresso fica. Essa chave nunca vai
  para a Play.
- **Mesmo projeto do .aab:** Capacitor 8 (Android 16 / API 36, Java 21), ajustado por
  `scripts/prepare-android.mjs` (tela cheia, deitado, permissões, versão).
- **Ícones:** saem de `assets/` pelo `@capacitor/assets`.

## Publicar na Google Play (App Bundle)

O workflow `.github/workflows/build-android.yml` gera a build de produção oficial: um
**`app-release.aab` assinado com a sua chave de upload**, pronto para a Play Console.

| | |
| --- | --- |
| Pacote | `com.buxaria.game` ("Buxaria", em `capacitor.config.json`) |
| Versão | `versionName` = `package.json` (1.5.0); `versionCode` = número da execução do workflow (ou o que você digitar ao rodar à mão) |
| Alvo | Android 16 (API 36), exigido pela Play para apps novos e atualizações desde 31/08/2026; mínimo Android 7 (API 24) |
| Ferramentas | Node 22, Capacitor 8, JDK 21 (o Capacitor 8 não compila com JDK 17) |
| Permissões | só `INTERNET` (o WebView do Capacitor) e `VIBRATE` (a vibração do jogo); ID de publicidade, rede, câmera, localização e afins removidos explicitamente |
| Painel DEV | fora (`VITE_DEV_PANEL=off`) |

**Quando roda:** à mão (aba Actions → "Android App Bundle (Play Store)" → Run workflow) e a cada
push na `main`. O GitHub só mostra o botão de rodar à mão para workflows que estão na branch
principal (`main`).

**O que sai:** o artefato `buxaria-1.3.0-aab-N` com o `app-release.aab`, para baixar na própria
execução (guardado 90 dias). O resumo da execução mostra o SHA-1 e o SHA-256 da chave de upload.

### 1. Gerar a chave de upload (uma vez, no seu computador)

Precisa do Java instalado (o `keytool` vem com ele; o Android Studio já traz um JDK).

```bash
keytool -genkeypair -v \
  -keystore buxaria-upload.jks -storetype PKCS12 \
  -alias buxaria-upload \
  -keyalg RSA -keysize 4096 -validity 10950
```

- `-validity 10950` = 30 anos (a Play pede pelo menos 25).
- Ele pergunta a senha (escolha uma forte e anote) e seus dados (nome, organização, cidade,
  estado, país: `BR`). No PKCS12 a senha da chave é a mesma do keystore.
- **Guarde o `buxaria-upload.jks` e a senha em dois lugares seguros** (gerenciador de senhas e
  um backup fora do computador). Nunca coloque no repositório: o `.gitignore` já ignora
  `*.jks`, `*.keystore` e os `.b64`.

### 2. Converter para Base64

```bash
# Linux
base64 -w 0 buxaria-upload.jks > buxaria-upload.jks.b64
# macOS
base64 -i buxaria-upload.jks -o buxaria-upload.jks.b64
```

```powershell
# Windows (PowerShell)
[Convert]::ToBase64String([IO.File]::ReadAllBytes("buxaria-upload.jks")) | Set-Content -NoNewline buxaria-upload.jks.b64
```

### 3. Criar os segredos no GitHub

Settings → Secrets and variables → Actions → **New repository secret**:

| Segredo | Valor |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | o conteúdo inteiro de `buxaria-upload.jks.b64` |
| `ANDROID_KEY_ALIAS` | `buxaria-upload` |
| `ANDROID_KEYSTORE_PASSWORD` | a senha que você escolheu |
| `ANDROID_KEY_PASSWORD` | a mesma senha (PKCS12); se ficar vazio, o workflow usa a do keystore |

Pela linha de comando (GitHub CLI): `gh secret set ANDROID_KEYSTORE_BASE64 < buxaria-upload.jks.b64`
(e `gh secret set ANDROID_KEY_ALIAS`, que pergunta o valor). Depois apague o `.b64`.

### 4. Enviar à Play Console

- Rode o workflow, baixe o artefato e envie o `app-release.aab` (Teste interno é o caminho mais
  rápido para conferir).
- No primeiro envio, aceite a **Assinatura de apps do Google Play**: o Google guarda a chave
  final do app, e a sua vira só a chave de upload (se ela se perder, dá para pedir a troca ao
  suporte da Play).
- **O pacote `com.buxaria.game` fica fixo para sempre depois do primeiro envio.**
- Cada envio novo precisa de um `versionCode` maior. Política de Privacidade:
  `https://gvsmodenezzi123-ui.github.io/domin-jogo/privacy.html`.

## Regras básicas

- Duplo-seis (28 pedras), 7 para cada lado, 14 no **Dorme**. 5 corações para cada um.
- A 1ª rodada (e qualquer rodada depois de empate) abre com a **maior bucha** das mãos.
  Depois disso, quem venceu a rodada anterior abre com qualquer pedra.
- Dano de cada vitória:

  | Vitória | Dano |
  | --- | --- |
  | Batida normal | 1 ♥ |
  | Batida de bucha (última pedra é dupla) | 2 ♥ |
  | Nas duas pontas (a pedra servia nos dois lados, ex.: 4\|2 em pontas 4 e 4) | 2 ♥ |
  | Cruzada (última pedra casa com as duas pontas) | 3 ♥ |
  | Tranca (menor soma de pontos na mão vence; empate não dá dano) | 1 ♥ |

- **Múltiplo de 5:** se a soma das duas pontas abertas fechar em múltiplo de 5, quem jogou ganha **+$3**.
- **Compra por turno:** 1ª grátis · 2ª custa $3 · 3ª custa 1 coração (nunca mata: precisa ter 2+). Máximo 3.
- **Passar a vez** (Patch 0.5.4):
  - nada encaixa e o dorme tem pedra: o botão fica apagado; a **1ª compra (grátis) é obrigatória**;
  - tem jogada e ainda não comprou: **PASSAR A VEZ ($3)** (sem saldo: **SALDO INSUFICIENTE ($3)**);
  - já comprou no turno (ou o dorme secou sem jogada): passa **de graça**;
  - comprou e não dá para comprar de novo (3 compras, dorme seco ou sem como pagar) e nada encaixa:
    **passe automático** com o aviso "SEM JOGADAS DISPONÍVEIS! TURNO PASSADO!".
- Dois passes seguidos (um de cada) = **tranca na hora**.
- Tranca também acontece sozinha quando a mesa fecha (pontas iguais e as 7 pedras do número na mesa)
  ou quando o Dorme secou e ninguém encaixa.

## Versão 2.0: Revolução Gráfica

Tudo o que aparece na partida foi repintado do zero em pixel art de alta densidade, sem imagem
baixada: cada peça é pintada por código num buffer de pixels (`paintKit` de
`components/art/botecoScene.js`) e mostrada num `<canvas>` ampliado sem suavização
(`PixelCanvas.jsx`, que guarda cada pintura por chave). Na mesa, 1 pixel vale 1,5 px de CSS, mais
denso que o cenário (2 px). As regras, a teia, as sementes e o save não mudaram.

### 1.0.1: otimização

- Modo infinito (`gameReducer.js`, `startLoop`): zerou, a vitória oferece MODO INFINITO; a mesma
  run segue em voltas (teia nova pela semente da run), rivais +1 coração por volta (chefes +2);
  morreu, acaba e guarda o recorde (`meta.js`, `buxaria_endless_best`).
- O Dono da Noite nas Peças Pretas e no Inferno: na metade dos corações, a forma verdadeira
  (`DemonShift.jsx`: a sala racha e cai em cacos; `landinferno`, `donoDemonio`, trilha `bossInferno`).
- Gráficos leves (`components/motion.js`, `liteGraphics`): a opção GRÁFICOS (AUTOMÁTICO, LEVES,
  COMPLETOS) nas configurações; no automático, o Android entra no leve. Sem o blur e as mesclas
  da sala, sem a camada WebGL dos efeitos, salas em menos pixels (`roomScale`) e no máximo três
  ajudantes desenhando os personagens (dois para os de fundo).
- Personagens que aparecem: o pré-carregamento do provador tem vez (`preloadTurn`) e, ao sair
  dele, o que sobrou não entra mais na fila na frente do seu personagem e dos da mesa.
- A mesa só bagunça na batida de carretão/cruzada que fecha a rodada: a pancada guarda as
  pedras da mesa daquela rodada e sai quando a mesa muda.
- As sombras das pedras saem junto com elas na varrida para o dorme (`tableSweep.js`).
- Pedra da Aurora (ÚNICA): o prêmio do desafio de lançamento, para o primeiro a zerar a campanha.
  Noite funda, contorno de ouro, a aurora dançando e a primeira luz cruzando (`art/tileFx.js`,
  `boreal` e o halo `aurora`). Sai só por código de resgate (no jogo fica só o hash) e tem botão
  no painel DEV para conferir.

### Fogo na mesa (pacote de gameplay, sem mudar a versão: segue 1.0.0)

- Base comum: a velocidade da partida (`src/engine/gameSpeed.js`, `buxaria:speed`, só local) e o
  canal de eventos dos efeitos (`src/engine/juiceBus.js`), emitido pelo detector de jogadas
  (`juiceDetector.js` + `useJuiceEvents.js`). Nada disso mexe em regra, semente, save ou rede.
- Sequência de múltiplos de 5 (`fiveStreak.js`, `FiveStreakHud`, `PixelFireCanvas`) acima do dorme,
  de 1x a 7x+, com fogo em pixel art e os efeitos de tela de cada degrau.
- Prévia da soma das pontas na vaga (`playPreview.js`), conferida contra o motor (solo e duelo).
- Cadeia de talismãs (`relicChain.js`), escalonada pela velocidade da partida.
- Hitstop, odômetro do placar e NO TALO! (`hitstop.js`, `Odometer`, `noTalo.js`); o alto impacto
  começa na soma 10, porque a mesa tem 2 pontas.
- Tilt do rival (`tiltWatch.js`, `RivalTilt`), velocidade 1x/1.5x/2x na mesa e nas configurações,
  limitador com teto no som, trilha tensa (+10%) e peso de chefe.
- Painel DEV: LABORATÓRIO 1.1 para testar tudo isso offline sem depender da sorte.
- Otimização: o FxLayer só mede a sala quando ela muda de tamanho (ResizeObserver), o hitstop
  só pausa as pedras e os efeitos do pouso e encurta com a velocidade da partida, a vinheta da
  sequência é uma camada só (sem mix-blend-mode no RGB) e o tilt mede a testa uma vez por rival.

### 1.0.0: o lançamento

- A contagem de versões recomeça: o jogo passa a ser a versão 1.0 (o `versionCode` do Android
  segue subindo a cada build, então o APK novo instala por cima e o progresso fica).
- O APK não tem mais painel DEV: sai um APK só, o do jogo. O painel segue no site, com o código.
- O jogo abre obrigatoriamente deitado no Android: além do manifesto, a tela pede a horizontal
  antes de desenhar, e o script troca qualquer outra orientação do projeto gerado.
- Página de download nova (`/baixar/`): visual de boteco, só para Android por enquanto, imagens
  feitas para ela (talismãs, pedras, lendárias, molduras, rivais, loja) e o painel de novidades,
  lido de `public/baixar/novidades.json`, atualizado a cada versão.
- Página de download: as skins (só visual, das comuns às lendárias) separadas das pedras
  aprimoradas (mecânica de jogo), e sem citar a lendária garantida dos baús.
- Página de download: um vídeo de uma partida contra o Tio Zé (`img/partida.mp4`) no lugar
  do print "AO VIVO", e o rodapé sem o link de todas as versões.

### 4.0.0: cinco mapas, cinco desafios e o perfil novo

- Atmosfera: nos cenários abertos 40 partículas atravessam a cena inteira, em várias alturas; a
  sombra de contato fica só na largura da mesa e a do busto só no corpo.
- Direção de arte da partida: uma camada global de luz e cor por cima da sala, do rival e da
  mesa (cone da lâmpada, vinheta, tom de cada cenário; no arraial a luz vem da fogueira e tremula),
  profundidade no fundo, sombras de contato atrás da mesa e no pé do busto, 12 partículas por
  cenário (poeira, fagulha, pólen, maresia), granulação 16-bit leve e marcas de uso no feltro.
- HUD: COMPRAR e PASSAR somem com fade fora da sua vez e o armário encolhe junto; a caixa da vida
  fica compacta (corações e talismãs em miniatura) e abre ao tocar nos corações, fechando em 5 s.
- Correção urgente do online: o elenco inteiro carrega em segundo plano no começo da sessão, com
  nova tentativa sozinha se a carga falhar (personagens não somem mais da mesa).
- Roda (clássico): sem jogada, compra uma pedra de graça; não encaixou, passa de graça. Dano da
  batida: normal 1, bucha 2, carretão 3 (tranca 1).
- Pixel art e economia (3 especialistas):
  - Estatísticas com todas as moedas: baús, loja, apostas, troco, códigos e o $ das runs por
    origem (livro-caixa novo, páginas CARREIRA / MOEDAS DA CONTA / $ DAS RUNS).
  - Correções: compra com Barbante contada uma vez, aposta resolvida não cobra de novo, garantia
    só zera com lendária nova, W.O. antes da 1ª rodada dá XP de derrota, textos de amistosa.
  - Lendária garantida a cada 12 baús; perfil novo começa com 300 moedas.
  - Cenários: luzes presas na arte em qualquer tela, fundo em escala inteira, piscadas de neon e
    TV no lugar certo, apagão da sinuca sem backdrop-filter.
  - Sprites: placa do rival nítida (sem scale), corações pequenos sem vazamento, pintas iguais em
    pé e deitada, prêmios do baú sem sobrepor, dorme em 2/3 exato.
- Revisão geral (os 8 especialistas):
  - Tela de erro com RECARREGAR e RESTAURAR BACKUP (nunca mais tela preta); aba antiga recarrega
    sozinha depois de um deploy; saves com checagem de tipo; aviso de versão nova; splash deitada.
  - Online: a aposta fica retida no começo (quem fecha o app paga), só o anfitrião decide o fim,
    a mão do anfitrião não sai da semente, um W.O. só por partida, cair a rede não zera o tempo da
    vez, backup sem fotos a cada jogada, REVANCHE no fim da noite.
  - Regras: Chumbo trava uma ponta, Dedal conta passes, tranca por passes só com o dorme vazio,
    Carteira até +4, Pacto soma antes da Mão Grande, Canivete não quebra a tranca fechada.
  - O Clássico de verdade na roda: compra de graça até encaixar, sem passe pago, 1 coração por rodada.
  - Economia: nível 50 com ~2.500 vitórias; baú a 500 com lendária garantida a cada 20.
  - Desempenho: personagens sob demanda, relógio online leve, arrasto por quadro, brilhos sem
    repintar, foto de 128 px.
  - Visual: acentos da fonte pixel, aviso visível no iPhone pequeno, toque de 44 px, mão maior,
    busto nítido; slam com antecipação, um golpe só, mesa e saia tremendo juntas; festa ao subir
    de nível; rival mais ágil.
  - Som: limitador na saída, toca no silencioso do iPhone e volta depois de ligação, variação nos
    sons repetidos, mudo desliga tudo.
- A fogueira do Arraial viva, pintada pixel a pixel (art/fireArt.js, roomSway `fire`): o miolo
  branco e amarelo, as línguas balançando, as toras cruzadas com rachaduras em brasa, o braseiro,
  a fumaça e as faíscas voando; a luz em volta tremula junto. Sem a pilha de toras de trás.
- O boteco voltou a ser o de antes (a arte nova saiu); a sala em 2× continua suportada
  (roomSway `swayScale`, camada `pulse`).
- A Pedra da Rainha: exclusiva, laca rosa com veios de ouro, pétalas caindo e o halo de ouro rosé
  com as joias girando; sai pelo código de resgate dela (pvp/redeemCodes.js).
- A tela inicial sorteia um cenário a cada vez que o jogo abre (nunca o mesmo da vez anterior) e
  fica nele; sem troca automática e sem botão. As pedras da mesa do menu animam como na partida.
- As músicas dos mapas e dos chefes no mesmo volume (medidas em LUFS e alinhadas pela do boteco).
- Polimento (o pacote "v4.1"): a tela inicial passa por todos os cenários do jogo (o salão e as
  12 salas), sorteando um ao abrir e trocando sozinha a cada 18 a 25 s com 1,2 s de esmaecer; o
  botão de paisagem no canto troca na hora. Cada cenário vem com a mesa da partida de lá (o feltro
  das salas de dentro e as mesas de plástico, tábua, concreto, caixote, crochê, compensado, fórmica
  e chita), e uma sombra atrás do logo e das tábuas deixa o menu legível em qualquer fundo
  (TitleLand: MENU_SCENES, MenuTable). As pedras dessa mesa são vivas como na partida (a skin
  animada anima e as duas pontas brilham).
- A placa do rival mostra o nome inteiro ("BAIANO DA SINUCA"), em até duas linhas, sem reticências.
- O balão de fala do rival ficou menor (até 185 px), creme envelhecido com borda fina, rente ao
  rosto, e some suave 3,5 s depois de aparecer (RivalSpeech `hideAfter`).
- Os gritos padronizados: BATEU!, BUCHA NA MESA!, CARRETÃO! (a cruzada) e TRANCOU!, com contorno
  preto grosso e entrada elástica, na altura do rival (fora do feltro) e somem sozinhos em ~1,2 s.
  O aviso da vez ("Sua vez", "Vez de...") virou uma faixa discreta presa na borda de cima da mesa.
- Batida de bucha ou de carretão: a última pedra sobe e cai com tudo (240 ms), baque grave de
  madeira (playFinalSlam), clarão e faíscas no ponto da batida, a mesa treme (tableHeavyShake) e as
  outras pedras pulam e ficam tortas no pano, mais perto da pancada mais forte (TableBoard
  `finaleSlam`); no solo, no duelo e na roda.
- Cinco mapas novos, cada um com a sua mesa e a sua trilha: FEIRA (caixote, baião) e QUINTAL
  (toalha de crochê, choro) liberados para todos; CONVÉS (compensado, carimbó), RODOVIÁRIA
  (fórmica, bolero) e ARRAIAL (chita, xote) exclusivos das apostas de 100, 500 e 1000 no online.
  Uma roda criada com aposta alta já abre no mapa dela (data/tableMaps.js).
- Cinco desafios novos, com prêmio: SEM DORME (Pedra de Brasa), LUA CHEIA (Pedra de Lua), MARÉ
  ALTA (Pedra de Rio), LEILÃO (Moldura do Leilão) e MADRUGADA (Moldura da Lua). As três pedras
  são animadas e valem em todos os modos.
- PERFIL: as molduras de nível, da loja e dos desafios viraram uma aba só, em páginas; a legenda
  embaixo de cada uma diz de onde ela veio. A aba ESTATÍSTICAS traz a carreira (o antigo Caderno
  de Fiado), que saiu da COLEÇÃO.
- COLEÇÃO: entram as abas MOLDURAS e PEDRAS (aparência), com o que falta e como conseguir; as
  pedras de efeito passam a se chamar APRIMORADAS.
- As vitrines (perfil, coleção, loja e desafios) mostram só a moldura, sem o retrato dentro.
- Moldura do Criador: ouro com rubis, faíscas douradas subindo e a coroa flutuando. Exclusiva do
  criador, sai só pelo painel dev (CONTA → MOLDURA DO CRIADOR); fica em `specialFrames`; passa pela
  rede (sanitizePeerProfile) e aparece na sala de espera e na mesa.
- Pedra do Criador: o negativo vivo da de marfim (face de anil, pintas brancas, contorno claro);
  uma faixa em diferença cruza a pedra e revela o positivo, com franja ciano e magenta, um cometa
  corre por dentro do contorno e o halo de prisma gira em volta. Viva também em repouso na mão
  (cada uma num ponto da volta); parada na mesa. Exclusiva, sai só pelo painel dev
  (CONTA → PEDRA DO CRIADOR); fica em `specialSkins` e só aparece no perfil e no álbum para quem tem.
- Conta na Nuvem (para todos, nas CONFIGURAÇÕES da tela inicial): login por e-mail com código (Supabase + SMTP do
  Brevo, sem biblioteca, só fetch), o save inteiro do aparelho (`buxaria…`, menos opções, som, sala
  e dev) vai para a nuvem quando muda (a cada 20 s e ao sair) com `rev` contra sobrescrita; aparelho
  em branco baixa sozinho, os dois mudados viram a pergunta com o resumo de cada lado; SAIR e
  APAGAR CONTA (exigência da Play). Tabela e regras em `supabase/schema.sql`; `CLOUD_PUBLIC` em
  `src/cloud/cloudConfig.js` (false = só no modo dev). A Política de Privacidade (jogo e páginas)
  conta o e-mail, o Supabase, o Brevo e como apagar a conta.
- DESAFIOS refeitos: o quadro dos desafios com o prêmio desenhado e o selo de vencido à esquerda,
  a ficha do escolhido (regra, prêmio, como liberar, os botões) à direita. Acabaram os cartões
  cortados entre as páginas.
- A queda do Dono da Noite: vencido o chefe secreto, antes da lousa, a cena na própria sala dele.
  As redomas dos corações racham e estouram, as almas saem, agarram o Dono e o arrastam para o
  fogo atrás da mesa; depois saem livres pela janela e o relógio parado na meia-noite volta a
  andar (DonoOutro.jsx, donoOutroPixel.js). Os avisos de conquista esperam a cena acabar.
- Chuva nova em pixel art (gotas em duas camadas) em todos os menus com chuva.
- O PROVADOR, o criador de personagem: o seu personagem no mesmo motor em volume do elenco, numa
  tela só, sem rolar. O espelho de camarim (de frente ou sentado na cadeira de madeira; as
  lâmpadas acendem quando o desenho fica pronto) e a lousa com ROSTO, CABELO, BARBA, CHAPÉU,
  ROUPA, ENFEITES, CORPO, FUNDO e ELENCO: amostras desenhadas com o próprio personagem, as cores,
  SORTEAR e desfazer; o elenco serve de ponto de partida. A bota de cano alto aparece de lado. Os
  quadros saem dos ajudantes (Web Workers, character/charRender.js) e ficam guardados no aparelho.
- A primeira vez: quem ainda não tem personagem passa pelo provador antes do menu. O Tio Zé
  recebe no salão, a cortina de veludo abre no provador (sem pular) e sai a carteirinha de sócio,
  com o apelido, a assinatura do Tio Zé e o carimbo de APROVADO (character/CharacterIntro.jsx).
- O provador rápido: trocar só a cor sai na hora (os tons de cada desenho ficam guardados e são
  repintados sem raios, num ajudante só para isso: tools/volume/custom.mjs, `recolorImage`);
  escolher uma amostra já põe o recorte dela no espelho enquanto o resto desenha; o espelho passa
  na frente das amostras na fila e os quadros de fundo saem do ajudante quando o provador abre.
- Tela inicial: o seu personagem senta do outro lado da mesa, no lugar do Tio Zé (e do rival da
  run salva), assim que o busto dele está desenhado.
- PERFIL: EDITAR PERSONAGEM abre o provador (no lugar da troca de rosto).
- Mesa online: cada um senta com o seu personagem. O código dele (`char`) vai no perfil da rede
  e em cada cadeira; os bots seguem com o elenco e quem ainda está numa versão antiga continua
  vendo um rosto do elenco (`face`).
- O save não se perde mais: o aparelho pede armazenamento persistente e guarda uma cópia do save
  no IndexedDB (cloud/localBackup.js, a cada 15 s e ao sair); se o save sumir (o Safari apaga o
  site depois de uns dias sem abrir), a cópia volta sozinha. A nuvem passou a ser automática e sem
  e-mail: login anônimo do Supabase e um CÓDIGO DO SAVE de 16 letras para levar o progresso a outro
  aparelho (SAVE NA NUVEM; `claim_save` em `supabase/schema.sql`).
- O elenco sem defeitos: o nariz de perfil não deixa mais ver o cenário (tools/volume/fixholes.mjs),
  a barriga e a perna não se separam ao desmaiar ou rir (o quadril preenchido em castHD.js), o
  objeto da mão que faz o emote some junto com ela (o taco, a colher, a moeda; fixprops.mjs e
  fixsil.mjs), sem farelos soltos no ar (fixislands.mjs), e a faixa refletiva do Marcão virou uma
  fita de verdade no peito. A mesa não mostra mais o rosto antigo enquanto o elenco carrega.
- A mesa: as pedras 14% maiores (o tampo deitado tem 11 linhas), a sombra de cada pedra no pano e
  as quinas do tampo no escuro.
- As salas com sombra de contato (o chão escurece embaixo e em volta de cada coisa; cena/render.mjs)
  e o reboco das fachadas (manchas, umidade, escorrido e trincas; as casas da feira com cimalha,
  janelas fundas, folhas abertas e sacadinha; cena/facade.mjs). As salas de fora mexem de verdade: renderizadas sem o
  que se mexe (cena/runroom.mjs, HOLE=1) e com as peças soltas por cima (art/roomSway.js): as copas,
  as palmas e as plantas no vento, as bandeirinhas, a roupa no varal, as lonas, as redes e o fogo. As salas de dentro e as telas
  também: a lâmpada da mesa balança no fio, os lampiões, a lousa do fiado, a flâmula, os cartazes e o
  toldo balançam, e o neon, a TV e as lâmpadas piscam (StageSway.jsx). A luz da sala acompanha a partida: apaga um
  pouco na vez do rival, clareia na sua, fica dourada quando você ganha a rodada e esfria quando perde.
- As LENDÁRIAS: cinco pedras (Fênix, Via Láctea, Tempestade, Baile e Abismo) no nível da do criador,
  vivas também na mão, com o efeito de dentro e o halo próprio de cada uma (art/tileFx.js), e as cinco
  molduras do mesmo tema (311 a 315) com as peças vivas: as asas da Fênix, o planeta em órbita, a
  nuvem com o raio, a máscara do baile e o olho do abismo (tools/online/framekit.py, index.css).
- A RARIDADE de tudo o que é visual: COMUM, RARA, ÉPICA, LENDÁRIA e ÚNICA (as do criador), na loja,
  no álbum, no provador e no baú (RarityTag.jsx; playerProgression.js: frameRarity, skinRarity).
- A LOJA DO TIO ZÉ refeita: o toldo listrado, a placa, as abas penduradas (PEDRAS, MOLDURAS, VISUAL e
  BAÚS) e as prateleiras com o nicho de veludo e a etiqueta de preço. Na aba VISUAL as roupas e os
  acessórios aparecem vestidos no seu personagem.
- Os BAÚS (a roleta): cinco, a 1000 moedas cada, um para cada par de lendárias (a pedra 2%, a moldura
  3%) e as roupas do tema dele (épica 16%, raras 36%, comuns 43%); repetido vira moedas
  (engine/lootChest.js, pvp/ChestRoulette.jsx).
- 20 roupas e acessórios novos para o personagem, à venda na loja e nos baús, travados no provador
  para quem ainda não tem: jaqueta de couro, agasalho, camisa florida, camisa estrelada, capa de
  chuva, blazer de lantejoula e jaqueta de escamas; chapéu de vaqueiro, de pescador, de chuva, cartola
  e chapéu de pirata; óculos escuros, de estrela e a máscara de baile; cordão de ouro, colar de lua e
  dente de tubarão; o brinco de raio e o palito de dente.
- O provador na primeira vez já abre pronto: o personagem sorteado é desenhado enquanto o Tio Zé
  conversa (o espelho e as amostras de todas as peças), com uma barra curta se ainda faltar algo.

### 3.8.0: a foto do perfil na mesa

- A foto do perfil ficou com mais qualidade (192×192, lisa) e vai para a mesa online numa cópia
  de 96×96 (pvp/profilePhoto.js): os outros veem a sua foto no saguão, nas cadeiras, no
  resultado e no duelo. Acabou o personagem sorteado.
- Quem tem foto escolhe o que usar, FOTO ou PERSONAGEM: no PERFIL e, na sala de espera, na
  miniatura USAR do lado do seu retrato (só você vê essa escolha). Dos outros, aparece a foto ou,
  sem foto, o personagem.
- Rede: `profile.photo` no HELLO (roda e duelo) e `photo` no T_SEAT (protocolo segue o 5, campos
  a mais); o espelho da mesa não leva fotos, elas ficam do saguão (table/SeatFace.jsx).

### 3.7.1: o seu nível na sala de espera

- Na sala de espera da roda, o seu retrato (VOCÊ) agora também mostra o quadradinho do nível
  (antes só os outros e os bots mostravam).

### 3.7.0: o código de resgate

- CONFIGURAÇÕES → CÓDIGO DE RESGATE (pvp/redeemCodes.js; no jogo só o hash do código). Cada um
  vale uma vez por aparelho (buxaria:resgates); maiúsculas, acentos e espaços não importam.
  BALNEÁRIO: nível 50, todas as molduras (nível, loja e desafios) e todas as pedras da loja.
  DELGADO: +5000 moedas.

### 3.6.0: o selo do nível por faixa

- O quadradinho do nível (sala de espera e onde mais aparece) muda com a faixa: 10–19 ouro com o
  reflexo da pedra de ouro; 20–29 vermelho com o brilho batendo; 30–39 prata com reflexo e
  faíscas de prata; 40–49 preto com o número vermelho aceso e faíscas vermelhas; 50 arco-íris com
  uma chaminha que troca de cor junto (pvp/OnlineAvatar.jsx, LevelBadge).

### 3.5.0: o código do painel DEV e a conta no painel

- Os 3 toques no logo agora pedem o código do painel DEV (só o hash fica no jogo,
  components/devCode.js). Certo, libera e já abre o painel; quem tinha liberado antes digita uma
  vez (a chave mudou para buxaria:dev:codigo). Liberado, os 3 toques no logo abrem o painel. O
  APK DEV (VITE_DEV_PANEL=on) segue liberado; o da loja (off) segue sem painel.
- No painel, CONTA · NÍVEL E MOEDAS: escolher o nível (− / + / campo / 1, 5, 10, 25, 50) e a
  quantia de moedas da conta (campo / 0, 500, 1000, 5000, 20000).

### 3.4.0: a loja maior, sem nível na partida e as pedras da campanha no perfil

- Loja: mais 5 pedras (Mármore de Balcão, Terracota, Vinho do Porto, Lápis-Lazúli, Gelo de
  Isopor) e 5 molduras animadas (Mesa de Sinuca, Calçadão de Copacabana, Xilogravura de Cordel,
  Pisca-Pisca de Natal, Vitral de Capela), de 550 a 1000. A vitrine vai de 5 em 5 (◀ ▶); as
  pedras do perfil, de 6 em 6.
- Na partida, o nível dos jogadores saiu do retrato (o tempo da jogada ficava em cima dele);
  segue na sala de espera.
- As pedras Marfim/Pretas/Prateadas saíram da sala de espera e das OPÇÕES: agora é no PERFIL →
  PEDRAS. Marfim todo mundo tem; Pretas abrem ao zerar a campanha; Prateadas ao zerar no difícil
  (valem na campanha e no online). Quem já usava Pretas/Prateadas nas OPÇÕES segue com elas.

### 3.3.0: a foto do perfil

- No PERFIL, IMPORTAR FOTO (depois TROCAR FOTO / TIRAR): a foto é recortada no quadrado do meio,
  reduzida para 64×64 e mostrada em pixel no retrato (canto da tela, perfil, molduras, loja e
  desafios). Fica só no aparelho (pvp/profilePhoto.js), nunca vai pela rede.
- Com foto, na mesa online você entra como um personagem sorteado (um por abertura do jogo); sem
  foto, segue o personagem escolhido.

### 3.2.0: as mesas de 500 e de 1000

- Duas mesas novas na aposta online: MESA OURO ($500, XP ×4,0) e MESA BICHEIRO ($1000, XP ×5,0),
  com fichas próprias (tools/online/onlinekit.py). Como as outras, só senta quem tem o saldo; a
  derrota perde a aposta.

### 3.1.0: molduras redesenhadas, as dos desafios e a dificuldade pagando mais

- As 18 molduras do retrato foram redesenhadas (tools/online/framekit.py), cada uma com a sua
  silhueta: coroa com pontas, diamante chanfrado, neon em tubos soltos, tampinhas, cristais de
  obsidiana, correntes vazadas... Nos retratos de 72 px para cima, 1 pixel da moldura vale 2 px.
- Os efeitos foram refeitos em camadas (brilho só no aro, faíscas, gotas, brasas, bolhas,
  confete, fumaça); só transform e opacity, em steps(). As Tampinhas também ganharam efeito.
- Cada desafio concluído dá uma moldura de retrato (201 Osso, 202 Bêbada, 203 Sangue), equipada
  no PERFIL, aba DESAFIOS (a que falta é só a silhueta). A Bêbada balança, a de Osso chacoalha
  e a de Sangue bate como coração. Quem já tinha vencido recebe na hora.
- Campanha: as Peças Pretas pagam ×1,5 e as Prateadas ×2 (XP e moedas da conta).

### 3.0.1: a abertura sem o menu piscando

- Ao tocar no portão de entrada, o menu aparecia por um instante antes da abertura (o portão some
  aos poucos e a abertura só montava depois). Agora o preto da abertura já fica embaixo do portão,
  então de lá sai direto para o logo.

### 3.0.0: a conta inteira (nível, XP e moedas em tudo) e a Partida Rápida

- A progressão virou da conta (engine/playerProgression.js): o NV de 1 a 50, o XP e as MOEDAS DA
  CONTA (começam em 100 e ficam para sempre; o dinheiro da run da campanha continua só dentro
  dela, para a loja do Valtinho).
- Tela inicial: o bloco da conta no canto de cima à direita (o retrato com a moldura abre o
  PERFIL, o NV com a barra de XP e as moedas) e a LOJA entre os botões do menu. O perfil e a
  loja saíram da mesa online (lá fica o mesmo bloco no canto; a mesa online cuida só do modo,
  da aposta e das salas). A barra de XP de baixo saiu.
- NOVO JOGO virou CAMPANHA, e logo embaixo vem a PARTIDA RÁPIDA, travada (cadeado, "Desbloqueia
  no Nível 5") até o NV 5.
- PARTIDA RÁPIDA: o dominó clássico contra os bots (2 a 5 na mesa: 7 pedras com 2, 3 e 4, e o
  dorme de 14, 7 ou nenhum; 5 pedras com 5 e 3 no dorme), sem talismã, sem pedra aprimorada,
  sem mapa e sem loja. 3 corações.
- Modos: o Buxaria (talismãs e pedras aprimoradas) é da campanha e do duelo 1×1 online; o
  clássico, da partida rápida e da roda de 2 a 5. As pedras e molduras compradas valem em todos
  (nos modos Peças Pretas e Prateadas, a pedra do modo fica).
- O que rende na conta:
  - campanha: vitória +45 XP e +8 moedas; chefe +110 XP e +20 moedas; derrota +15 XP; zerar a
    campanha +40 moedas a mais (um aviso no alto da mesa mostra o que entrou);
  - partida rápida: vitória 30 + 8 por jogador de XP e 6 + 2 por jogador de moedas; derrota
    +10 XP;
  - online: o XP de sempre (com o multiplicador da aposta); moeda só nas mesas apostadas: a
    amistosa agora dá só XP.

### 2.52.1: sem spoiler no perfil

- No PERFIL, as molduras de nível que ainda não abriram aparecem só como silhueta (o "?" e o
  nível que falta); a aba DA VENDINHA e a aba PEDRAS mostram só o que você comprou (a vitrine
  inteira fica na vendinha).

### 2.52.0: a vendinha do online

- Na calçada da mesa online, a porta do Bar do Tio Zé (com a placa VENDINHA pendurada) abre a
  loja do online, fora da campanha: tudo se compra com as moedas das mesas apostadas.
- 5 pedras (só a aparência, nas mesas online: duelo e roda, por cima da escolha das opções):
  Cobre Batido (500), Mogno de Sinuca (600), Jade do Oriente (750), Madrepérola (850) e Neon da
  Lapa (1000).
- 5 molduras, em pixel art própria: Tampinhas de Boteco (500), Azulejo Português (650, animada),
  Bandeirinhas de São João (750, animada), Confete de Carnaval (900, animada) e Diamante do
  Bicheiro (1000, animada). Os outros na mesa veem a moldura comprada.
- Comprar pede confirmação (o segundo toque); o que já é seu fica em USAR / TIRAR. Quem não tem
  o saldo vê quanto falta.
- No PERFIL, três abas: MOLDURAS (as de nível), DA VENDINHA (as compradas; as que faltam
  mostram o preço) e PEDRAS (a padrão das opções ou uma comprada), para trocar sem ir à loja.

### 2.51.1: a proporção certa em qualquer celular

- A partida, a roda e o duelo foram montados para a tela deitada do iPhone (~2,16 : 1). Em
  Android 16:9, tablet (4:3, 16:10) ou dobrável comprido, a sala, as cadeiras e o HUD
  desencontravam (gente sentada em cima da mesa, a sala cortada e ampliada demais no tablet).
  Agora a mesa fica sempre numa faixa entre 2 : 1 e 2,6 : 1, no meio da tela, com tarjas
  escuras em volta quando sobra espaço; as cenas de palco (menu, mapa, lojas, online) e os
  modais continuam usando a tela inteira, e o menu e os emotes da mesa acompanham a faixa.
- No APK, o tamanho de fonte do sistema (Acessibilidade) não estica mais o texto do jogo para
  fora das caixas.
- Na tela da mesa online, o TREINAR COM BOTS aparece mesmo sem apelido.
- Tela inicial: as pedras de pé do Tio Zé aparecem de costas (lisas, com o pino de latão, sem
  pinta) e a serpente na mesa é um jogo de verdade (2|5 · 5|1 · 1|4 · 4|6 · 6|6 · 6|3 · 3|0 · 0|2 ·
  2|2, cada ponta encaixando na vizinha, as pintas no lugar certo).
- O Tio Zé não escurece mais a cada piscada ou fala: os quadros por cima do busto ganham o mesmo
  filtro de cor do busto.
- A barra de XP fica colada no canto de baixo à direita e some sozinha quando algum botão fica
  embaixo dela.
- As molduras animadas (do nível 10 em diante) se mexem mesmo antes de abrir (no perfil) e com o
  "Reduzir Movimento" do iPhone ligado; só a opção ANIMAÇÕES do jogo para elas.

### 2.51.0: o perfil online

- O perfil do modo online (no aparelho): carteira de moedas própria (começa com 100), nível de 1
  a 50 (XP para o próximo: `floor(100 · nível^1,32)`), o rosto (um personagem do jogo, até chegar
  o criador de personagem) e a moldura equipada.
- Dez molduras, uma a cada 5 níveis: Madeira de Boteco Entalhada (parada) e, animadas só com
  transform e opacity, Latão Polido, Copo Suado, Ficha Clandestina, Fumaça de Bar, Chumbo &
  Correntes, Ouro de Bicheiro, Neon da Madrugada, Obsidiana Vulcânica e Coroa da Buxaria.
- No hub, a aposta da mesa: Amistosa (vitória +10, XP ×1,0), $10 (×1,3), $25 (×1,6), $50 (×2,2) e
  $100 (×3,0); as que passam do saldo ficam travadas, e quem não tem o saldo não senta. O botão
  PERFIL abre a lousa com o retrato, o nível, a experiência, o seletor de rosto e as molduras.
- A recompensa: derrota dá 15 de XP e tira a aposta; vitória dá 60 (duelo) ou 45 + 10 por jogador
  (roda), vezes o multiplicador da mesa, e o pote (a aposta de cada outro jogador; nas duplas,
  dividido). Cada partida paga uma vez só; sair da roda apostada no meio é perder a aposta. Os
  bots não apostam nem pagam, e o treino com bots não rende.
- O nível dos outros no canto de cima da foto (saguão, mesa e pódio) e a moldura de cada um; a
  sua barra de XP fica no canto de baixo à direita fora da partida.
- A roda passa a ser o Clássico: 7 pedras para cada um com 2, 3 e 4 (com 4, sem dorme: sem
  jogada, passa a vez) e 5 com 5.
- Protocolo do duelo 4 e da roda 5 (o perfil no HELLO e a aposta na configuração).
- A tela da mesa online deitada foi refeita: na calçada do Bar do Tio Zé (o fundo em volume e o
  pintado foram refeitos, com a porta do bar aberta e o povo jogando lá dentro), os dois modos são
  cartazes de lambe-lambe no muro, com gravuras próprias em duas tintas (o escolhido fica na luz
  do poste, com o carimbo); embaixo, a carteirinha (o retrato com a moldura, o apelido e o
  PERFIL); no cavalete, o que se faz no modo escolhido (a aposta em fichas, abrir a mesa, o
  código para sentar e o treino). As regras do duelo abrem numa lousa por cima.

### 2.50.0: os menus em volume

- A tela inicial em volume: o salão do boteco com a prateleira acesa, o neon, a TV e a janela de
  chuva, e a mesa de feltro do rival por cima dele; o menu em tábuas de volume.
- A Coleção é um livro de couro com pesponto e quinas de latão, folhas pautadas que descem para a
  lombada, a fita de marcar, abas de couro (a escolhida, de papel), nichos e a moldura de ouro do
  item; a carreira (as estatísticas) nas mesmas folhas. As configurações ganharam as cantoneiras, o
  trilho, a alça de latão e as chaves em volume.
- Os quadros de giz (pausa, opções, desafios, placar da mesa, pedras novas) com moldura de madeira
  em meia-esquadria e cantoneiras de latão; as tábuas dos botões e as teclas de dominó em volume
  (`art/menuVolume.js`, gerado por `tools/volume/cena/novo/menukit.mjs`).
- Os cenários das telas deitadas em volume: o Balcão de Maletas (a luz da dificuldade por cima),
  o beco dos imprevistos com o lambe-lambe rasgado, a calçada da mesa online, o saguão da roda e a
  sala do fim da run (com o balcãozinho por cima do rival).
- As cinco maletas em volume (`casekit.mjs`): fechadas, abertas (o forro, o que vem dentro e a tampa
  de pé), as correntes, o cadeado e as fichas de dificuldade. Chegam à parte; enquanto não chegam,
  fica o desenho de antes. O visual clássico não mudou.

### 2.49.0: as lojas em volume

- A Loja do Valtinho refeita em volume (`tools/volume/cena/novo`): a parede verde com as
  prateleiras de garrafa, a lâmpada, o neon ABERTO, o quadro-negro, o mostruário com o toldo
  listrado e as lampadinhas, e o balcão de ponta a ponta com o vaso de planta e o copo de dados,
  que agora passam na frente do Valtinho (a faixa do balcão vem à parte, por cima dele). As peças
  da prateleira têm o nicho escuro, a almofada e a etiqueta de preço de papel; o painel de
  detalhe, a tábua com as cantoneiras de latão e a vitrine de veludo.
- O Mercado Negro em volume: o beco de tijolo molhado com a lanterna vermelha, os canos e a janela
  gradeada de luz roxa, o quadro de veludo capitonê com o trilho de ferro e o balcão por cima do
  Corvo; a madeira roxa, o vão quase preto, a tábua de cantoneira vermelha, o botão de sangue e as
  peças penduradas na correntinha, com o nicho e a etiqueta de papel.
- O porão do Seu Tião em volume, no palco deitado (`LandStage` recebe agora uma imagem pronta): o
  tijolo úmido, a calha de luz fria em cima dele, os canos, as prateleiras de tralha, a caixa de
  ferramentas vermelha na frente e as moedas em volume voando até o bolso.
- Nas outras regiões, a luz da região por cima do mesmo fundo, como na pintura: o roxo do neon da
  sinuca e o vermelho do submundo do bicho (no Mercado Negro e no porão).
- Os fundos chegam à parte (`art/novoBacks.js`); enquanto não chegam, fica o desenho de antes.
  O visual clássico não mudou.

### 2.48.0: o mapa da campanha em volume

- O mapa do visual novo refeito em volume (`tools/volume/cena/novo`): a mesa de tábuas escuras
  debaixo da lâmpada, o caderno de fiado (a capa, o maço de folhas, a espiral de arame, a fita
  crepe e o clipe), a tábua da direita pendurada nas correntes, a tábua do topo, as tampinhas e o
  lápis. O fundo (896 × 414, em 256 cores) chega à parte (`art/novoBacks.js`, `art/stages/map.js`);
  enquanto não chega, fica o desenho de antes.
- Os pontos do mapa em volume (`art/novoVolume.js`): as molduras (madeira, ouro no ponto aberto,
  ferro nas mesas trancadas e a dourada do chefe, com a coroa e a faixa), o fundinho de cada tipo
  de ponto (as garrafas do boteco, a parede de tijolo e o neon da sinuca, o damasco do escritório
  do bicho, o toldo da loja, o tijolo do beco, o feltro do Seu Tião, a chuva do imprevisto) e os
  obstáculos: o engradado da loja, o beco do ???, as moedas do Seu Tião e a porta do beco.
- As tábuas, os vãos, o botão de ouro, as etiquetas de papel e a fita amarela das regiões em
  volume, em 9 fatias; as pedras e as moedas da mesa também.
- O painel da direita sempre cabe: o JOGAR fica preso no pé da tábua e, quando a mesa tem regra,
  o cartão aperta (antes o botão sumia para fora da tela).
- O caderno não usa mais o filtro de sombra (mais leve no iPhone).

### 2.47.0: as salas, as mesas e o HUD em volume

- As 7 salas da mesa deitada (o Boteco da Esquina, a sinuca, o escritório do bicho, a sala da
  noite, a calçada, a praia e a praça) refeitas em volume, no mesmo encanamento dos personagens
  (`tools/volume/cena`): modeladas em 3D, iluminadas pelas luzes de cada uma e passadas para pixel
  art. A câmera agora está na mesma perspectiva do tampo: o chão e a mesa ficam paralelos e a mesa
  não parece mais em pé.
- Cada sala é uma imagem larga (1040 × 414, em 256 cores) num módulo à parte
  (`art/rooms/<sala>.js`, por `art/roomHD.js`), que só chega quando precisa; a do rival da vez já
  vem desde o mapa. O jogo corta o meio que cabe na tela, com a altura inteira (nas telas mais
  compridas aparece a sobra dos lados). Enquanto não chega, fica a pintura de antes.
- Nas salas de dia, o céu e o mar continuam os de antes, com as nuvens e as ondas andando atrás da
  sala nova; as árvores agora fazem parte da sala.
- As mesas em volume, no dobro da resolução: o feltro (`art/tableVolume.js`) e as mesas de dia
  (`art/tableKindsVolume.js`). A mesa das velas segue a de antes.
- O HUD em volume (`art/hudVolume.js`): os corações, os nichos dos talismãs, a caixa de nogueira com
  as cantoneiras de latão, as bandejas de veludo, a lousa das pontas, as teclas de comprar e passar
  e as placas de tábua dos assentos no online.

### 2.46.0: os personagens em volume

- Os 33 personagens (os 30 rivais, o Valtinho, o Seu Tião e o Corvo) refeitos do zero: cada um
  foi modelado em 3D (cabeça, rosto, cabelo, chapéu, roupa, mãos e o objeto dele), iluminado e
  passado para pixel art fora do jogo (`tools/volume`), com contorno, tons por material e os
  detalhes à mão por cima. No jogo ficam só os quadros prontos, no dobro da resolução de antes,
  em dois pedaços por personagem que chegam em segundo plano na abertura: `art/cast/<personagem>.js`
  (o parado e os humores, leve) e `<personagem>.g.js` (os emotes, o grosso, que só aparecem na
  roda). Enquanto não chegam, vale o desenho antigo.
- De frente (o busto atrás da mesa, braços para baixo) e sentado de lado, de corpo inteiro (a
  cadeira, as pernas e o corpo de cima em camadas), com os humores (piscando, falando, pensando,
  convencido, apanhando). O retrato da lista e da loja é o recorte do busto novo.
- Os 7 emotes feitos com as mãos, em movimento: o braço sobe do descanso (dois quadros), o gesto
  mexe no seu ritmo (o joinha e o negativo bombeiam, o dedo treme, o aceno abana, as palmas batem,
  o "calma aí" desce devagar e a risada sacode) e o braço desce no fim, de frente e sentado de
  lado. A troca de quadros é do `RivalBust.jsx` (`useGestureMotion`), não mais do CSS.
- A abertura é só a tela preta com o BUXARIA, que acende e apaga.
- O `PixelCanvas` tem o tamanho da pintura (o CSS segue o mesmo) e guarda as pinturas grandes
  por orçamento de pixels.

### 2.45.2: a tela quebrando sem derrubar o celular (campanha)

- A morte da campanha às vezes fechava o jogo no celular: cada caco é uma cópia da tela, e a
  mesa em 3D, a luz e as camadas encostadas nelas iam juntas em cada cópia. Agora:
  - 9 cacos em vez de 17 (os mesmos da roda);
  - o brilho da luz (WebGL) não vai para as cópias;
  - nada dentro das cópias monta contexto 3D;
  - cada caco que já caiu sai da página e devolve a memória;
  - enquanto a cena roda, a tela de verdade (coberta pelos cacos) some e a luz em WebGL para.
- No pico (as trincas abrindo), de ~98 para ~35 telas de camadas na placa de vídeo e de 41 mil
  para 23 mil elementos. O desenho é o mesmo.

### 2.45.1: otimização

Medido no Chromium com o processador 4× mais lento (como um celular), em cada tela parada:

- **Animações que acabavam e ficavam "valendo"** (a entrada de cada pedra na mesa, o clarão
  dela, o anel da bucha, o coração rachando, a entrada dos painéis): com `both`, cada uma seguia
  segurando uma camada própria na placa de vídeo para sempre. Agora só seguram o começo
  (`backwards`), e a pedra fica no estado normal dela. Na mesa da campanha: de 121 para 69
  camadas.
- **Corações:** só o último coração vivo bate (na roda de 5 eram 25 corações batendo, cada um
  uma camada). Na roda: de 48 para 28 animações e de 125 para 78 camadas.
- **Tela de título:** a chuva e a poeira andavam repintando a área a cada quadro; agora andam
  por transform (só composição). Pintura de 158 para 14 ms por segundo.
- **Sala de dia:** a vinheta e a sala viraram um canvas só (uma camada de tela cheia a menos).
- **Luz da mesa (WebGL):** procurar pedra nova lê a posição de todas as pedras e força o
  layout; agora é a cada 120 ms, não a cada quadro.
- **Abertura do app:** o som do dano (~150 KB), o online, o DEV, o chefe secreto, a tela
  quebrando e a abertura vêm em pedaços à parte, buscados logo que o jogo fica ocioso
  (`lazyIdle.js`): o pedaço que o celular lê para abrir o jogo ficou bem menor.
- A cortina das trocas de tela não pede mais camada própria o tempo todo.

### 2.45.0: os emotes com a mão do personagem

- **Na roda, o personagem faz o emote com a própria mão** (`art/figGesture.js`), em vez da mão
  solta ao lado: de frente, o antebraço sobe de trás da beirada da mesa e a mão fica ao lado do
  rosto; de lado, sentado, o braço de cá sai da mesa e a mão vai para a frente do rosto. A mão é
  pintada na pele dele, com o punho da roupa dele, e o rosto acompanha (o deboche no negativo e
  no dedo, os olhos fechados e a boca aberta na risada, com a mão no peito ou na barriga).
- **As palmas batem** (as mãos se afastam e se juntam, quadro a quadro) e entra um emote novo,
  o **calma aí**: as duas mãos abertas na altura do peito, descendo e subindo devagar.
- O joinha foi redesenhado pixel a pixel: os quatro dedos dobrados empilhados na frente do punho
  e o polegar subindo do lado de fora (de frente; de lado, virado para quem ele olha).
- Quem não tem retrato (o duelo on-line) e o seu próprio emote continuam com a mão solta.

### 2.44.3: o relógio da vez e o luminoso apagando

- O relógio da vez de cada jogador na roda estava em fonte preta miúda no dourado: agora é
  dourado aceso no fundo escuro, maior e com contorno (o da cadeira e o do cartão).
- O luminoso que falha nas salas fechadas (CERVEJA GELADA, SINUCA, o do bicho) apagava pondo
  uma mancha preta maior que ele por cima, e o que se via era um quadrado preto piscando. Agora
  é um filtro que escurece só o próprio luminoso: ele fica apagado, com as letras ainda ali.

### 2.44.2: no online, a morte é só um escurecer

- **A roda caía quando alguém perdia todas as vidas.** A tela quebrando faz uma cópia da tela
  para cada caco; numa roda de 5 isso passava de 60 mil elementos e de 300 telas de memória de
  vídeo, o bastante para o navegador do celular fechar e recarregar o jogo (e, se era o dono da
  roda, a sala de todo mundo caía junto). No online (roda de 2 a 5 e duelo) não tem mais cacos:
  a tela escurece até o preto e clareia já no modo espectador (ou no placar), em 2 segundos
  (`DeathFade.jsx`).
- A quebra da campanha continua igual, mais leve: cada caco do tamanho dele, os canvas viram
  uma imagem só e o 3D de enfeite vira 2D nas cópias (de ~340 para ~100 telas de memória).

### 2.44.1: um ritual só

- Depois do ritual dos Necróticos, a entrada do Dono não desenha mais o círculo antigo (o trovão
  com as runas no chão): do breu com o coração vai direto aos olhos e à revelação.

### 2.44.0: as entradas dos chefes e o ritual do Dono

- **Entradas novas para os 8 chefes** (`BossIntro.jsx` + `bossIntroStage.js`, toda em WAAPI):
  primeiro o número de cada um (a navalha cortando o breu, a chapa de ferro despencando, a
  cortina de veludo com chuva de moedas, o globo da rifa cuspindo a bolinha, os leques de
  plumas, a sirene com o holofote na mira, o relógio da dívida e o carimbo COBRADO, a porta de
  aço); depois as faixas de cinema, a faixa na cor do chefe com riscos de velocidade, o retrato
  em silhueta que acende num clarão com tranco, o nome batendo letra por letra, os corações e a
  fala escrita no balão. Som novo no clarão.
- **O ritual do Dono da Noite** (`secretRitual.js`): os três Necróticos saem da hotbar e vêm
  arrastados até o meio da tela, giram cada vez mais rápido enquanto o círculo, os triângulos e
  as runas se desenham, travam num clarão vermelho com trovão e voltam arrastados para os nichos;
  daí a entrada dele segue do breu (coração, runas, olhos). Com menos movimento, sem ritual.

### 2.43.1: na roda, a morte curta

- Na roda online, a morte vai só até o último caco cair (uns 5 s) e logo fica o modo espectador:
  sem as três luzes, a pedra e o letreiro, que ficavam longos para quem vai assistir.

### 2.43.0: a morte nova, "O BAR FECHOU"

- **A morte virou uma cena de 10 s** (`ScreenBreak.jsx`, toda em WAAPI):
  - **As trincas** (0–3 s): três golpes, cada um com clarão, tranco e a tela chegando mais perto;
    a cada um, uma leva de trincas corre do impacto para fora (com galhos finos e a teia de arcos
    em volta do impacto), exatamente onde o vidro vai se partir. O coração bate duas vezes e a
    cor vai embora; no fim as trincas brilham e abrem um fio.
  - **O vidro** (3–5,5 s): a tela se parte em uns 17 cacos (células de Voronoi em volta do
    impacto, com a imagem da tela em cada um), com quina clara, espessura, lascas na beirada e
    riscos, que caem girando em 3D, os de perto primeiro.
  - **A última pedra** (5–9,7 s): a luz acende três vezes, piscando como lâmpada velha, e em cada
    uma a pedra de dominó em pé está mais longe; na terceira a lâmpada é vermelha (a pedra no tom
    dela), a pedra balança, tomba, levanta poeira e a luz morre.
  - **O fim**: no escuro, o letreiro de LED vermelho "O BAR FECHOU" acende falhando e sobem os
    botões. Na campanha: TENTE NOVAMENTE, VOLTAR e VER A LOUSA (a conta da run de antes); no
    duelo 1x1: VOLTAR e VER O PLACAR; na roda online, sem botões, e depois fica o modo espectador.
  - Cada caco leva só o pedaço da tela que aparece nele (o resto sai da cópia): uns 7 mil nós no
    total, em vez de 55 mil.
  - Som próprio, no tempo da cena (os golpes, o coração, o vidro, a lâmpada, a pedra, o LED).
- **Luminoso das salas fechadas**: nunca chegava a apagar (o degrau da animação segurava tudo até
  o fim). Agora falha, apaga e solta faíscas como previsto na 2.40.

### 2.42.0: a roda continua sem o dono

- **A roda online não acaba quando o anfitrião sai** (`table/tableRoaming.js`). O anfitrião
  manda, a cada mudança, uma cópia da mesa para o herdeiro (a primeira pessoa ligada, na ordem
  das cadeiras). Se o anfitrião sair, ou cair de vez, o herdeiro abre o mesmo código, segue a
  partida de onde parou (bots, relógio, rodadas) e os outros reconectam nele sozinhos. A cadeira
  de quem saiu fica fora (W.O.), como a de qualquer jogador; se ele só caiu, tem o prazo de
  sempre para voltar, agora como convidado. Só acaba se não sobrar ninguém ligado.
- Os convidados esperam a roda voltar por até 2,5 min (antes, 1 min).
- Saiu o aviso "A mesa mudou antes da sua jogada. Tente de novo.": quando uma jogada chega
  atrasada, a mesa de agora é mandada de novo e a tela se acerta sozinha.

### 2.41.0: emotes de gesto, árvores balançando, nuvens andando de verdade

- **Emotes novos**: são gestos do personagem. A mão dele (na cor da pele e com a manga da roupa
  dele) sobe ao lado do rosto e faz o gesto: joinha, joinha para baixo, dedo do meio, aceno e
  palmas (as duas mãos, com o estalo); na risada ele chacoalha rindo, com os "HA" subindo. O
  rosto acompanha. As carinhas amarelas saíram.
- **Árvores**: as copas da praça e as palmas dos coqueiros da praia balançam com o vento, cada
  uma no seu tempo, presas no tronco.
- **Nuvens**: andavam a 1,2 px por segundo (não dava para ver) e ficavam congeladas quando o
  aparelho pedia "reduzir movimento". Agora andam a 7 px por segundo e só param com a opção do
  próprio jogo.
- As sombras de gente passando no fundo das salas fechadas saíram.

### 2.40.0: a vida das salas e a lupa enchendo a tela

- **Salas vivas** (`SceneAmbient.jsx`), por relógio: toda partida vê, mas não é toda hora.
  - Abertas (calçada, praia, praça): pássaros cruzam o céu (a cada 28–60 s), o sol dá um
    brilho (16–30 s) e folhas caem das árvores e dos coqueiros (9–20 s). As nuvens e o mar já
    andavam.
  - Fechadas (boteco, sinuca, bicho): o luminoso falha e apaga soltando faíscas, com a luz da
    sala caindo à meia-luz por uns 3 s (a cada 40–80 s); e sombras de gente passam lá no fundo
    (25–55 s; na sala do Dono da Noite, mais lentas). Tudo atrás da mesa e dos personagens.
  - A primeira vez de cada coisa vem cedo (entre 3 e 25 s). Com as animações reduzidas, nada.
- **Lupa**: a mesa inteira enche a altura da tela e o leque da sua mão passa por cima da
  beirada de baixo (antes a mesa era espremida no espaço acima da mão).

### 2.39.0: banho de loja, mapa e menus; as árvores da praça; caça a bugs

- **Loja**: a luz do lustre respira, o neon falha, a mercadoria escolhida sobe e flutua, um
  brilho corre no botão dourado, e a prateleira e o balcão entram deslizando.
- **Mapa**: a parada da vez pulsa, as paradas respondem ao toque, a coroa do chefe flutua, o
  carimbo da região bate na folha e o painel do lado entra deslizando.
- **Quadros de menu** (desafios, créditos, opções): quinas de latão na moldura, o título
  sublinhado a giz e os cartões de desafio com relevo.
- **Praça**: as copas das árvores viraram copas de verdade (uma massa fechada, sombra embaixo,
  tufos claros do lado do sol, beirada rendada) com galhos saindo do tronco; antes eram bolinhas
  verdes soltas.
- **Caça a bugs**: 400 partidas sorteadas da roda (2 a 5 cadeiras, com e sem duplas, corações e
  tentos, com desistências) conferindo a cada passo que nenhuma pedra some, ninguém trava e a
  vez nunca fica com quem saiu: nada encontrado (o teste fica no projeto). Os créditos diziam
  "nenhuma gravação" (a respiração do dano agora é gravada): corrigido.

### 2.38.1: o painel DEV tira vida de você

- Dois botões novos no painel DEV (RECURSOS E MESA), para testar a piscada do dano e a tela
  quebrando: **−1 VIDA EM VOCÊ** e **SE MATAR** (zera as vidas e acaba a run).

### 2.38.0: personagens mais vivos, o chão em perspectiva, a quebra e a piscada melhores

- **Personagens**: piscam (cada um no seu tempo), balançam de leve quando parados e, a cada
  jogada falada (o balão), inclinam para a mesa e mexem a boca. Vale para os de frente e os de
  lado, e o rival da campanha também pisca.
- **Mapas**: o chão de todas as salas agora foge para o fundo na mesma perspectiva (`groundOf`
  em `landRooms.js`): as tábuas do boteco, o cimento da sinuca, o taco e o tapete do bicho, as
  ondas da pedra portuguesa da calçada e da praça e as emendas do deque da praia diminuem e
  convergem para o horizonte, como quem senta na mesa vê (antes eram pintados chapados).
- **Tela quebrando**: lascas de vidro saltam da rachadura e caem girando, mais trincas finas, um
  soco de zoom na batida e as metades continuam se afastando devagar.
- **Piscada do dano**: a vista balança (o tranco e a tontura) enquanto embaça e volta ao foco.
- **Lupa**: um pouco maior (26% mais perto que a mesa inteira, antes 12%).

### 2.37.1: o som do dano toca no celular

- O som do dano não dependia mais só do jogo: era um MP3 que o aparelho precisava decodificar,
  e no celular não chegava a tocar. Agora vai em amostras cruas (µ-law de 8 bits, 22.050 Hz) e
  o jogo monta o áudio sozinho, sem decodificador.
- O volume segue a trilha (15% dela): se a música está mais alta nas opções, a respiração
  acompanha (ou segue os efeitos, se eles estiverem mais altos).

### 2.37.0: o dano com respiração de verdade, o zumbido e a vista embaçada

- A piscada do dano ganhou som de novo, agora **gravado**: a falta de ar enquanto o olho fecha e
  o ofegante quando abre (gravações limpas de ruído de fundo, do apito do microfone e do vento
  do sopro batendo nele), com o **"tuin"** do ouvido zunindo (um apito fino perto de 4 kHz, com
  a ondulação lenta de dois tons quase iguais) que entra no golpe e some devagar. Tudo numa faixa
  só, embutida no código (`engine/hurtSoundData.js`): funciona offline e é uma voz só.
  No volume padrão a respiração fica a 15% da trilha e o zumbido a 10%; a trilha continua
  abafada e baixa durante o golpe.
- A **vista embaça** junto da piscada (fecha embaçando, abre borrada e volta ao foco). Com as
  animações reduzidas, não embaça.

### 2.36.1: o desmaiado fica na mesa até o fim

- Quem cai continua **desmaiado na cadeira até a partida acabar** (antes, desde a 2.15, a
  cadeira sumia da roda no fim da rodada em que a pessoa caiu).

### 2.36.0: quem cai desmaia na cadeira

- Na roda, quem perde as vidas não vira mais cinza com um X: **desmaia** ali mesmo. Olhos
  fechados e caídos, com olheira, a boca mole e um fio de baba (o humor `out`, pintado de frente
  e de perfil); quem senta lá na frente tomba de lado e escorrega atrás da beirada, quem senta do
  lado cai para trás no encosto (a cadeira fica parada). Respira devagar e três estrelinhas rodam
  em volta da cabeça. A plaquinha continua com a colocação ("FORA · 2º").

### 2.35.3: código de sala só com números

- O código das mesas online agora é só de **números** (5 dígitos, `MESA-48213` no duelo e
  `RODA-48213` na roda): fácil de ditar, e o campo abre o teclado numérico no celular. Códigos
  colados com letras ou espaço são limpos; os antigos, com letras, não valem mais.

### 2.35.2: pisca a cada dano, a tela quebra limpa, a lupa e os emotes

- A piscada vem em **todo** dano: antes ela dependia do golpe continuar na lista curta de
  eventos e, quando a rodada seguinte começava, sumia no meio (ou nem aparecia).
- Sem som na piscada (a respiração saiu); fica só a trilha **abafada e baixa**, voltando devagar.
- A tela quebrando fica igual ao que estava na tela: a cópia guarda o quadro exato de cada coisa
  que estava animando (antes as pedras e os avisos que estavam entrando sumiam na cópia), copia
  a luz da sala e o preto e branco virou uma camada por cima (no Safari, filtro numa camada tão
  grande sumia ou piscava).
- A lupa voltou a ser a mesa inteira, centrada, só 12% mais perto (a de 2.33.1 ficava grande
  demais e pulava atrás das pedras).
- Os emotes ficam **na frente** dos personagens: de quem senta do lado, na frente do rosto; de
  quem senta lá na frente, do lado da cabeça, por cima de tudo.

### 2.35.1: a piscada aparece em todo aparelho

- A piscada do dano fica acima do quadro do fim da rodada (antes podia ficar por baixo dele) e
  numa camada própria, para o tampo 3D da mesa não furar por cima no Safari.
- Sem o embaçado por `backdrop-filter` (pesado e instável animado no Safari) e com a caixa de
  tamanho explícito; sai da tela sozinha no fim.
- Com as animações reduzidas, em vez de sumir, a vista escurece e clareia no mesmo ritmo.

### 2.35.0: tomou dano, a vista pisca

- Perdeu um coração (sem cair): a vista **pisca** como pálpebras. Fecha devagar, embaçando,
  com um vermelho nas bordas; fica um instante no escuro, entreabre, pisca de novo e abre de
  vez. Vale na campanha, no duelo 1x1 e na roda online.
- O som é a **respiração** de quem levou o golpe: o fôlego fundo pela boca enquanto o olho
  fecha, o ar preso e, quando abre, o ofegar, que vai se acalmando até sumir. É um fluxo de ar
  contínuo sintetizado amostra por amostra (`engine/breath.js`): cada fôlego emenda no outro e
  nenhum é igual (força, duração, boca e voz variam). É gerado uma vez num momento ocioso e
  tocado no volume dos outros efeitos.
- Enquanto isso, a **trilha fica abafada e baixa** e volta devagar conforme a respiração acalma.

### 2.34.1: a tela quebra em duas de verdade

- Perdeu: uma foto parada da tela é cortada em duas pela rachadura; as metades dão um tranco e
  se separam (a de cima sobe girando para um lado, a de baixo desce girando para o outro), com o
  vão escuro no meio e a borda clara da quebra, e vão ficando em preto e branco.

### 2.34.0: perdeu, a tela racha

- Quando você perde a partida, a tela **racha em duas** (o estalo do vidro, um tranco, a fenda
  preta abrindo entre as metades) e fica em **preto e branco**. Só depois vem o resto:
  - **campanha**: a tela de fim de jogo (por cima da tela rachada);
  - **duelo online 1x1**: o resultado do duelo;
  - **roda online / treino**: o modo espectador (a cor volta devagar); se a partida acabou com a
    sua queda, o resultado.
- Com animações reduzidas: sem tranco, a fenda aparece direto e a tela segue mais rápido.

### 2.33.1: a lupa chega mais perto

- Ver a mesa (lupa) agora aproxima de verdade: a mesa ocupa pelo menos 75% da largura da tela
  e a câmera mira as pedras jogadas (com folga), sem passar da beirada; a sua mão continua
  embaixo para jogar.

### 2.33.0: a roda de 2 a 5, jogar olhando de cima e os emotes

- **Roda de 2 a 5**: até 5 na mesa (você e mais 4: um de cada lado e dois lá na frente). Todos
  recebem o mesmo tanto: com 5, cinco pedras para cada um e as 3 que sobram ficam no dorme (com
  4, seis e o dorme de 4, como antes). O saguão ganhou a 5ª cadeira e o pódio lista o 4º e o 5º.
  Mesas de versões diferentes não sentam juntas (protocolo 4).
- **Ver a mesa (lupa)**: olhando a mesa de cima, a sua mão continua embaixo: escolhe a pedra e
  joga na ponta sem sair da lupa (a mesa de cima cabe no espaço acima da mão). Tocar fora da mesa
  volta, como antes.
- **Emotes** (roda online e treino): o botão ao lado da lupa abre seis (Kkkk, joinha, hmm, bravo,
  chorando, pegando fogo). O emote aparece atrás de quem senta do lado, do lado de quem senta lá na
  frente e, o seu, em cima da sua vida; sobe, fica um pouco e some. Para não poluir: um por
  cadeira de cada vez, um intervalo de 2,5 s entre dois de quem manda, e os bots só reagem de vez
  em quando no fim da rodada (no máximo dois).

### 2.32.3: quem senta do lado respira (a cadeira fica parada)

- Os personagens de corpo inteiro das laterais da roda agora se mexem como os de frente: do
  quadril para cima eles respiram, pendem pensando, se inclinam para a mesa quando batem e tremem
  no golpe, com a fumaça e o brilho do olho junto. A cadeira e as pernas ficam paradas (a figura
  é pintada em três camadas: a cadeira, as pernas e o corpo de cima).

### 2.32.2: as pedras de quem senta do lado ficam na borda

- Na roda, as pedras de quem senta nas laterais ficam de pé em cima do aro, seguindo a linha da
  beirada (antes a fileira entrava no tampo e, nas mesas de aro fino, ia parar no meio do jogo).

### 2.32.1: correção do build da 2.32.0 e personagens pintados mais depressa

- Cada forma do desenho dos personagens agora só varre a caixa onde ela pode cair (a figura sai
  idêntica): o corpo sentado pinta ~8× mais rápido e o busto ~2× (menos engasgo na primeira vez
  que um humor aparece). O teste novo passava do tempo no build da página.

### 2.32.0: na roda, quem senta do lado aparece de corpo inteiro

- **Mesa de 2 a 4** (deitado): quem senta nas laterais não é mais só a cabeça e os ombros.
  Os 30 personagens ganharam o corpo inteiro sentado de lado na cadeira, com a cabeça do mesmo
  tamanho de antes: o tronco, o braço com a mão na beirada da mesa, as pernas entrando embaixo do
  tampo e os sapatos, cada um com a roupa dele (terno com lapela e gravata, avental, uniforme com
  faixa e distintivo, túnica, saia, calça). A cadeira é de madeira; na Calçada do Bar, a de
  plástico branco. Os humores, a boca falando, a fumaça e o brilho do olho continuam.
- **As pedras de quem senta do lado** ficam de pé no tampo, junto da beirada, numa fileira quase
  na diagonal que sai da mão e vai para o lado de lá (as de perto um pouco maiores).
- O HUD de baixo fica por cima das cadeiras. Quem senta na frente continua atrás da mesa.

### 2.31.0: as nuvens e o mar andando

- Nos cenários de dia as **nuvens** andam devagar pelo céu (passam por trás dos coqueiros, das
  árvores, da igreja e na frente do sol) e no Quiosque da Praia as **cristas do mar** vão e vêm,
  em duas faixas em sentidos opostos. A sala é pintada em camadas (o céu atrás, as nuvens, o mar,
  a sala por cima com buraco no céu) e o que anda é só `transform`, de 1 em 1 pixel da cena: a
  pixel art não borra e o iPhone só compõe. Com animações reduzidas, fica tudo parado.

### 2.30.0: três cenários de dia, com mesa, trilha e som próprios

- **Cenários de dia** (deitado), com o sol pintado e no shader (o brilho, os raios girando
  devagar e os reflexos da lente), sem a lâmpada pendurada:
  - **Calçada do Bar**: a mesa de plástico branca na pedra portuguesa, na frente do Bar do Canto;
    trilha *Pagode de calçada*. Joga aqui o Tonho do Gás.
  - **Quiosque da Praia**: a mesa de tábua pintada de azul no deque, o mar com as faíscas do sol
    piscando na água; trilha *Bossa do quiosque*. Joga aqui o Zeca Charreteiro.
  - **Praça do Coreto**: a mesa de concreto pintada de verde, a igreja e o coreto, a luz passando
    pela copa das árvores no chão; trilha *Forró da praça*. Joga aqui a Dona Neide.
- **Mesas online**: os três entram como salas do duelo e da roda de 2 a 4, cada um com a trilha
  dele. Com sete salas, a escolha virou ◀ SALA ▶ (pula a sala secreta que ainda não abriu).
- **O som da pedra muda com o tampo**: na mesa de plástico um "toc" mais leve e oco, com o
  estalinho dos pés; na tábua a batida seca na madeira. As outras mesas continuam como antes.
- Na mesa branca o aviso da vez sai em tinta escura. Só muda o que se vê e se ouve: regras,
  sorteio, seed e save continuam iguais.

### 2.29.2: a roda online volta sem a lâmpada

- Desfaz a 2.29.1: na mesa de 2 a 4 a lâmpada pendurada cobria o nome de quem senta no fundo, então
  ela continua só com a luz (sem o corpo da lâmpada) e a plaquinha volta para cima da cabeça.

### 2.29.0: o clarão da pedra mais discreto e a Coleção com a folha cheia

- **A pedra caindo na mesa**: a pedra comum levanta só um anel fino e morno, curto, sem o
  arco-íris nem as faíscas (parecia que tinha caído uma rara). A pedra aprimorada mantém um anel
  na cor dela, mais contido. O anel da bucha também ficou mais leve.
- **Coleção** (visual novo): a folha da esquerda com 4 fileiras de 6 (24 por folha), enchendo a
  página até a paginação; a última folha completa com nichos vazios.

### 2.28.0: ver a mesa é o jogador se levantando

- **Ver a mesa** (deitado) virou uma animação de verdade: o jogador se levanta (a cena dá uma
  descida curta, com um balanço leve da cabeça), olha para baixo (a parede, o rival, a lâmpada e
  as velas saem por cima, a beirada de perto some por baixo) e a mesa do cenário fica de frente
  e grande (~0,6 s). Ao sair, o caminho de volta, com o assentar no fim (~0,5 s), e o rival e o
  HUD voltam junto com a sentada (não aparecem de repente depois). Vale para todas as mesas
  (a do cenário, a de mogno, a das velas e a da roda online).

### 2.27.1: correção do build da 2.27.0

- A posição da mesa para a câmera de cima é medida no toque da lupa (não durante o desenho): o
  lint do React barrava a publicação do PWA.

### 2.27.0: ver a mesa é a câmera subindo

- **Ver a mesa** (deitado): a própria mesa da partida gira até ficar vista de cima e cresce para
  caber na tela (≈0,4 s para subir, ≈0,3 s para voltar). Sem personagens nem HUD enquanto está em
  cima; toque em qualquer lugar (ou Esc) para voltar. Como é a mesa de verdade, vale para todas:
  o pano e a madeira do cenário, a de mogno, a das velas do Dono da Noite e a mesa da roda online.
  Em pé continua a vista ampliada de antes.
- A madeira da beirada de perto sem os blocos claros do verniz gasto.

### 2.26.1: a lupa no traço do menu

- O botão de ver a mesa ganhou uma lupa desenhada no mesmo traço do ícone de menu (osso com
  contorno escuro, luz em cima e sombra embaixo).

### 2.26.0: a mesa mais bonita, o leque mais baixo e a lupa ao lado do MENU

- **A mesa** redesenhada: a luz da lâmpada mais quente no pano, a estampa de losangos do pano de
  carteado, a madeira do aro polida com o veio comprido e o filete de latão, a tabela de veludo
  com o degrau claro e a frente com friso de latão e moldura. Saíram as manchas brancas, riscos,
  nós e queimados que pareciam defeito.
- **O leque da mão** mais baixo e as pedras um pouco menores: com três fileiras de pedras na mesa,
  o pano fica todo livre.
- **A lupa (ver a mesa)** no visual novo fica do lado esquerdo do MENU, no mesmo estilo.
- Painel DEV: ENCHER A MESA (uma corrente comprida, para testar).

### 2.25.0: Configurações e Coleção das propostas; encaixes da loja e do mapa

- **Configurações** (visual novo): a placa de madeira com SOM (efeitos e música), JOGO (vibração,
  animações, visual, pedras online), REVER O TREINO, POLÍTICA DE PRIVACIDADE e RESETAR PROGRESSO.
- **Coleção** (visual novo): o livro vermelho com as abas TALISMÃS, PEDRAS, RIVAIS e CARREIRA (o
  Caderno de Fiado agora mora dentro dela).
- **Loja e Mercado Negro**: o painel de compra encaixado (o COMPRAR não passa mais da margem).
- **Mapa**: as fotos enchem a moldura inteira, nos pontos e na placa do lado.
- **Mesa de 2 a 4**: a caixa da vida sem a fileira vazia embaixo.

### 2.24.0: a loja, o mercado negro e o mapa das propostas, no visual novo

- **Loja** (visual novo): a tela da proposta: o Valtinho no balcão, a prateleira sob o toldo com
  talismãs, pedras de grife e pacotes numa fileira, o painel do item escolhido com COMPRAR e a
  sua bolsa (toque para vender), REEMBARALHAR e o dorme. Comprar agora é em dois toques
  (escolher e COMPRAR); preços, sorteio e regras são os mesmos.
- **Mercado Negro** (visual novo): o Corvo, os necróticos pendurados no veludo, o painel com
  COMPRAR em sangue e a bolsa.
- **Mapa** (visual novo): o caderno da proposta com os pontos em molduras, bem mais espaçados
  (a folha rola de lado), sem a legenda; a placa do lado mostra o ponto escolhido e o JOGAR.

### 2.23.0: loja, beco e mapa no visual novo; pedras pretas e pratas no online; MENU no canto

- **Loja, beco e mapa** (visual novo): luz mais quente, placa de madeira, o dinheiro e os preços
  em ouro, as teclas principais em tábua dourada (a do beco, em sangue). Mesmas funções.
- **HUD da mesa** (visual novo): o MENU foi para o canto de cima à direita; a caixa da esquerda
  ficou mais curta.
- **Modo online**: PEDRAS ONLINE nas opções e no saguão da roda: marfim, pretas ou pratas. É só
  enfeite: cada jogador vê as suas.

### 2.22.0: a mesa de 2 a 4 sem múltiplo de 5

- **Mesa online/local (2 a 4, roda e duplas)**: fechar múltiplo de 5 não paga mais nada, os bots
  não correm atrás dele e o marcador de PONTAS ao lado do dorme saiu do HUD. Na campanha solo
  tudo continua igual.

### 2.21.0: o HUD novo mais discreto e o leque mais baixo

- **HUD da mesa** (visual novo): nogueira escura com filete de latão, peças menores; o ouro fica
  só no dinheiro e na tecla que vale agora (COMPRAR acesa em ouro, PASSAR em vermelho).
- **O leque da mão** afunda no pé da tela (nos dois visuais): sobra mesa para jogar.

### 2.20.0: o visual novo (madeira e ouro), com o clássico nas opções

- **OPÇÕES → VISUAL: NOVO / CLÁSSICO**: o novo é o padrão; o clássico deixa tudo como era.
- **Tela inicial** (novo): letreiro dourado e o menu em tábuas pregadas: CONTINUAR em ouro, NOVO
  JOGO, MESA ONLINE, DESAFIOS, COLEÇÃO e CONFIGURAÇÕES. O Caderno de Fiado virou a aba CARREIRA
  da COLEÇÃO.
- **HUD da mesa** (novo): o rival numa placa de madeira pendurada, com a polaroide, a vida e o
  dinheiro, e os talismãs embaixo; as suas coisas e as da mesa em duas caixas de charuto com
  cantos de latão (vida no feltro vermelho, talismãs nos nichos, dinheiro na bolsa de ouro e o
  MENU; o dorme no feltro verde, as pontas na lousa, COMPRAR e PASSAR). Mesmas funções e regras.

### 2.19.0: a mão do parceiro e o sinal da dupla; o shader da luz refeito

- **Duplas: você vê as pedras do seu parceiro** (abertas, de pé na beirada dele) e pode **marcar
  uma pedra** tocando nela: é o sinal "joga essa". Ele vê a marca (!) em cima da pedra na mão
  dele; tocar de novo desmarca, e o sinal some quando a pedra sai da mão. Só a dupla enxerga; não
  gasta a vez nem mexe no relógio. O bot parceiro joga a pedra pedida quando ela encaixa.
  (Motor: ação `SIGNAL` em `table/tableEngine.js`; a rede manda como intenção.)
- **O shader da luz refeito por dentro** (`fx/fxShader.js`, a mesma interface): a luz cai como
  luz de verdade (miolo quente, cauda fria), halo em anel e estrela de quatro pontas nas fontes,
  facho volumétrico com raios, duas camadas de poeira e o brilho ondulando no feltro, fumaça
  enrolada que pega a cor de cada luz, reflexo das pedras aprimoradas no feltro com o risco de
  luz correndo na borda, onda com as cores separadas e faíscas quando a pedra cai, e a saída em
  16 degraus pontilhados com as sombras puxando para o frio.

### 2.18.0: a roda com um jogador em cada lado, os perfis e a mesa quadrada

- **Roda de 4 com um jogador em cada lado da mesa**: o próximo senta à sua direita, o seguinte
  na frente e o último à sua esquerda (com 3 na roda, um de cada lado). Quem senta nas laterais
  aparece **de perfil**, olhando para o tampo, com a plaquinha, a vida e as pedras dele.
- **Os 33 personagens de lado** (`art/figProfile.js`): a mesma ficha e os mesmos materiais da
  figura de frente, com o tronco em três quartos, a orelha e o olho do desenho de referência,
  cabelos, chapéus, barbas, óculos e roupas de perfil, nos cinco humores e falando.
- **Rosto feminino** (Neide, Cida, Sofia, Sorô e Odete): queixo fino, nariz delicado, cílios,
  pálpebra pintada, sobrancelha arqueada, lábios cheios e ombros mais estreitos.
- **A mesa quadrada**: bem mais estreita e funda (a largura que você marcou); o tampo passou a
  ter 16×12 casas e a corrente começa no meio dele. As regras de encaixe não mudaram.

### 2.17.0: os personagens refeitos do zero, a mesa mais quadrada e o HUD discreto

- **Os 33 personagens (30 rivais + Valtinho, Seu Tião e o Corvo) refeitos do zero**, no nível do
  desenho de referência (a Dona Neide): figura de 88×84 com a cabeça grande, rampas de sete tons
  por material (pele, cabelo, pano, metal), rosto modelado pela luz da lâmpada (testa clara, o
  lado direito na sombra, a volta do queixo), olho com branco, íris e pupila, nariz com luz e
  narinas, lábio, orelha desenhada, cabelo em mechas (uma apoiada na outra), chapéus, roupas
  (gola, lapela, renda, nervura do tricô, costura da manga) e o objeto de cada um redesenhado.
  O motor novo: `art/figKit.js`, `figHead.js`, `figHair.js`, `figBody.js` e `figurePixels.js`;
  o busto da mesa é a figura inteira e o retrato 64×64 é o recorte dela.
- **O chefe secreto (o Dono da Noite) com os olhos brilhando em vermelho de verdade**: uma luz
  que pulsa e tremula por cima do desenho (só `transform` e `opacity`), no busto e no retrato.
- **A mesa da partida mais quadrada**: mais funda, um pouco mais estreita e com menos fuga; as
  pedras da mesa ficaram ~15% maiores (a corrente e as regras de encaixe não mudaram).
- **HUD mais discreto**: os armarinhos (vida, talismãs, dorme, COMPRAR e PASSAR) em 3/4 do
  tamanho, a placa do rival menor e os bustos menores, abrindo espaço dos lados da mesa.

### 2.16.0: ver a mesa de cima, os personagens repintados, a mesa e o HUD caprichados

- **Ver a mesa**: a tecla da lupa no canto de cima à direita abre a mesa vista de cima, sem a
  perspectiva, com as pedras no maior tamanho que cabe na tela (`components/BoardZoom.jsx`).
  Toque em qualquer lugar para voltar. Vale na campanha, no duelo e na roda.
- **Personagens** (os 33, no retrato e no busto): cinco tons por material (entrou o brilho), o
  pontilhado só na virada de um tom para o outro (a roupa não fica mais riscada), a cabeça como
  volume (testa e maçã acesas, têmpora e queixo na sombra), a linha do queixo separando o rosto
  do pescoço, o ombro redondo com a sombra da cabeça no peito, o braço como cilindro, a faixa de
  brilho no cabelo e a barba por fazer como sombra em xadrez (era um quadriculado duro).
- **Mesa**: o filete de latão embutido no aro, cantoneiras de latão nos quatro cantos, o pesponto
  do pano acompanhando a tabela e menos lascas e riscos no aro.
- **HUD**: a vida e o dinheiro do rival numa bandeja de veludo, alinhada embaixo da plaquinha.

### 2.15.2: os brilhos das aprimoradas em pixel, alinhados na pedra

- Os brilhos das pedras aprimoradas saíram do CSS borrado e da aura do shader (que não caíam na
  grade da pedra e "pulavam" pixels) e viraram tiras de quadros pintadas pixel a pixel na mesma
  grade da pedra (`components/art/tileFx.js`), passando quadro a quadro: o reflexo em faixa de
  escada com a estrelinha (Ouro, Rubi, Âmbar e a pedra escolhida), o arco-íris em faixas (Cristal,
  Obsidiana), os fiapos subindo (Fantasma) e o halo de fora em degraus seguindo a quina, que bate
  como coração no Rubi e respira nos outros. A trinca do Chumbo e o mosquito e as bolhas do Âmbar
  ficam gravados na pintura, sem passar por cima dos pips.
- As molduras de seleção (a escolhida, a bucha escolhida, a que dá para jogar e a ponta aberta)
  também em pixel, seguindo a quina em degraus. A luz da lâmpada na pedra só escurece por igual.

### 2.15.1: as pedras em pixel art de verdade e o leque da referência

- Todas as pedras (as comuns, as Peças Pretas e Prateadas, todas as aprimoradas e o verso) são
  pintadas pixel a pixel (`components/art/tilePixels.js`) e mostradas ampliadas sem suavização,
  no desenho de referência: a quina arredondada em degraus, o contorno escuro, o marfim em faixas
  com a luz em cima e à esquerda, a lateral grossa embaixo e fininha à direita, os pips redondos
  de pixel (sempre com folga entre eles, nunca colados), o friso preto e o pino de latão. As
  aprimoradas guardam por cima as camadas vivas do CSS (brilho, rachaduras, faíscas).
- A mão no arco da referência: as pedras lado a lado, quase encostadas, cada uma girando 6,4° a
  mais a partir do centro reto e descendo em parábola nas pontas, inteiras na tela.

### 2.15.0: quem sai da roda fica assistindo

- Na roda online (e no treino com bots), quem perde todas as vidas some da mesa: a cadeira sai
  e ficam só os que continuam (o X de giz aparece só até o fim da rodada em que a pessoa caiu).
- Quem saiu vira espectador: a tela passa a ser a de um dos que seguem jogando, com a mão dele
  aberta na bancada, os corações dele no armarinho e a roda girada a partir dele. As setas da
  plaquinha "ASSISTINDO" trocam de jogador; as teclas de jogar ficam travadas. Nas duplas, com o
  parceiro ainda na mesa, você assiste só a ele (as pedras dos adversários não vazam).
- O anfitrião manda para quem saiu as mãos de quem continua (`viewFor` ganhou `watch`); quem
  joga continua recebendo só a própria mão.
- Correção: se quem ia abrir a rodada saía (W.O.) antes da 1ª pedra, a mesa travava esperando
  uma pedra que ninguém tinha. Agora a abertura passa para a maior pedra de quem ficou.

### 2.14.1: a roda não pinta mais a tela na cor de quem joga

- Na mesa de 2 a 4 deitada, a tela inteira ganhava um véu e uma borda na cor da cadeira da vez
  (a cadeira ocupa a cena toda, e o destaque feito para o cartão em pé pintava tudo). Saiu: a
  cena fica igual em todas as vezes; quem joga se vê pela plaquinha acesa com luz de lâmpada e
  pelos segundos, numa chapinha de latão igual para todos.

### 2.14.0: os armarinhos da mesa, a roda mais limpa e os avisos da partida refeitos

- **Os armarinhos**: na mesa deitada, as peças soltas pela tela (a coluna de nichos, os
  corações, o MENU redondo, o dinheiro no alto, o dorme na parede, a soma das pontas e as tábuas
  de COMPRAR e PASSAR) viraram dois móveis de madeira, um em cada canto de baixo, pintados em
  pixel art na mesma madeira dos nichos da hotbar (cornija, colunas de pinho, painel de imbuia e
  pregos de latão, com a luz da lâmpada batendo do lado da mesa):
  - **o seu, à esquerda (baixinho)**: os talismãs nos nichos (até 3 por fileira, sempre em 2
    fileiras: 4 vagas ficam 2 + 2, 5 ficam 3 + 2 e 6 ficam 3 + 3, sem o móvel crescer), a vida
    num sulco forrado de veludo vermelho e, embaixo, o nicho do MENU ao lado da plaquinha de latão
    com o dinheiro;
  - **o da mesa, à direita**: a lousa com a pilha do dorme, quantas sobram, as 3 compras a giz e,
    depois do risco, a soma das PONTAS; embaixo, as teclas-nicho de COMPRAR (com o preço) e PASSAR,
    e a que é o caminho acende por dentro, com o friso de latão pulsando. Tocar na lousa compra.
  - Nas telas mais quadradas (16:9) os dois encolhem um pouco para não cobrir os cantos da mesa.
  - No duelo on-line, igual ao solo (com os nichos dos talismãs); na mesa de 2 a 4, sem talismãs e
    sem dinheiro, o da esquerda fica só com a vida e uma tecla MENU larga.
- **A mesa de 2 a 4**: quem senta na roda ficou um tiquinho menor, as pedras na mão de cada um
  são as mesmas do rival da campanha (de pé na beirada, com as costas de ébano e o losango de
  latão) e a parede não muda mais de cor a cada vez (sai a luz na cor da cadeira atrás de quem
  joga; a plaquinha de quem joga acende com luz de lâmpada). A jogada de cada um (JOGOU 5|5,
  PASSOU) virou uma etiqueta ao lado da plaquinha, sem cobrir o rosto.
- **Os avisos da partida, num jeito só** (solo, duelo e roda):
  - o grito (NAS DUAS PONTAS!, BATEU!, TRANCOU!, SEM JOGADA!) virou um letreiro em pixel numa
    faixa escura que some nas pontas, com fio de latão (ou vermelho, quando é contra você) em cima
    e embaixo; carimba e assenta, sem girar, sem balão de quadrinho, sem caixa listrada e sem
    escurecer a tela;
  - os talismãs, as regras e o dano saem numa etiqueta escura com o fio na cor de quem ganhou ou
    perdeu, e o nome do talismã acende ("CANECA: +1♥");
  - o múltiplo de 5 é o número dourado da soma com o +$ embaixo, numa peça só (sem o rótulo
    amarelo à parte), igual no solo, no duelo e na roda;
  - a pedra que o rival jogou aparece só em texto, sem caixa;
  - o balão de fala é papel liso de borda fina, sem as pautas.

### 2.13.1: a aura das pedras aprimoradas no lugar certo

- A aura do shader nas pedras aprimoradas agora segue a pedra de verdade: cada uma marca os seus
  quatro cantos na tela (girada no leque, deitada em perspectiva na mesa) e a luz contorna esse
  formato, só por fora, sem cobrir a cara da pedra nem virar um retângulo torto. Com pedra
  aprimorada na tela, a aura acompanha a cada quadro (o leque balançando, a pedra arrastada).

### 2.13.0: uma sala para cada região, as velas do Dono da Noite, a luz em shader e a sala no online

- **Uma sala para cada região**, pintadas do zero com a luz da tela inicial (as cores de verdade
  de cada coisa e a luz por cima, em degraus pontilhados; o que brilha por si ganha o halo):
  - **Boteco da Esquina**: o reboco verde descascando no tijolo, a faixa de azulejo português,
    a placa do FIADO SÓ AMANHÃ, a flâmula, o relógio parado, o letreiro CERVEJA GELADA, a
    lâmpada nua sobre a prateleira de garrafas (com o vidro de ovo colorido), a cadeira de
    plástico, os engradados e o freezer.
  - **Clube da Sinuca Clandestino**: o porão de tijolo com a tubulação, o neon SINUCA com a
    bola 8, a porta de ferro com a SAÍDA acesa, a régua de tacos (um quebrado) sob a arandela
    de gaiola, o marcador de bolinhas, o cartaz do torneio e as duas mesas de sinuca do fundo
    sob as luminárias verdes, com um jogador passando giz no taco e a fumaça nos fachos.
  - **Submundo do Jogo do Bicho**: o papel de parede vinho em ogiva, o lambri de mogno, o
    retrato do patrão de terno branco e a tabela dos 25 bichos sob as luzes de quadro, a luz
    vermelha da rua pela persiana, a poltrona chesterfield com o charuto, o abajur de franja,
    a mesa do bicheiro com a luminária de banqueiro, os maços e o telefone, e o cofre.
  - **O Dono da Noite**: a janela gótica com a lua cheia presa na rosácea atrás dele, as
    cortinas de veludo amarradas, a coleção de corações nas redomas (uma vazia, esperando), o
    relógio parado à meia-noite e o mármore preto em xadrez.
- **As velas do Dono da Noite**: sem lâmpada no teto. Quatro castiçais de latão cravados no meio
  do canto do aro (a mesma conta da perspectiva da mesa), as de lá menores; a cera derramada no
  aro e escorrendo pela saia, a luz quente de cada canto pintada no tampo e a chama em pixel
  art, cada vela tremendo no seu tempo. As pedras pegam a luz da vela mais perto, e a fala
  dele não cobre mais a vela do canto.
- **A luz em shader** (WebGL), por cima da sala, da mesa e das pedras: o neon que pisca, a vela
  que tremula, a lâmpada que zumbe, a poeira dançando no facho das luminárias, a fumaça que só
  aparece onde a luz bate, o luar entrando em fachos, a persiana piscando, a aura das pedras
  aprimoradas (ouro com faíscas, rubi batendo, cristal com o arco-íris na borda, chumbo,
  fantasma soltando fiapos, âmbar, obsidiana), na mesa e atrás da sua mão, e o clarão de cada
  pedra que cai (a bucha mais forte, na cor da pedra). Na grade de pixels da cena, a 30 quadros
  por segundo; sem WebGL o jogo fica como era, e com animações reduzidas a luz para.
- **Online, a sala e a trilha**: quem abre a mesa escolhe onde se joga, no duelo (SALA E
  TRILHA) e na roda (SALA, nas regras da casa): Boteco, Sinuca, Bicho ou Noite; a sala vem com a
  música dela e vale para todos. A Noite (com as velas) só aparece para quem já sentou com o
  Dono da Noite na campanha.
- **Roda online, trocar de lugar no saguão**: toque numa cadeira vazia (ou de bot) para sentar
  nela, ou no ⇄ de alguém para pedir para trocar (a pessoa aceita ou recusa). Assim você escolhe
  a sua dupla. O protocolo da roda mudou: todos na mesa precisam estar na 2.13.

### 2.12.1: o leque vivo, a mão arrumada no arraste, a Rubi nova e as pedras em pixel art

- **Leque vivo**: as pedras da mão balançam de leve, cada uma no seu tempo; a pedra tocada (ou
  com o mouse em cima) sobe um tico e as vizinhas abrem espaço; quando uma pedra sai ou chega,
  as outras assentam com um tico de mola.
- **Arrumar a mão**: arraste uma pedra para o lado e solte onde quiser. Ela segue o dedo e balança
  com o embalo, e as outras deslizam para dar lugar. A ordem é só da tela (vale até o fim da
  rodada; as compradas entram no fim): a regra, a semente e a IA não mudam. Um toque rápido
  continua selecionando a pedra.
- **Rubi Sanguinária**: saíram as bolinhas subindo. Agora é uma gema lapidada cor de sangue:
  facetas chapadas, pips de granada escura com a quina acesa e um halo em degraus de pixel. A
  selecionada bate como coração no halo, uma faixa de luz atravessa as facetas e uma estrelinha
  pisca na quina.
- **Pedras em pixel art** (normais, pretas, prateadas e todas as aprimoradas): a face em faixas
  chapadas em vez de degradê, o pontilhado de 2 px na sombra de baixo, os pips e o pino do friso
  chapados com a quina dura, a quina da pedra mais curta, a luz da lâmpada em anéis e a sombra no
  pano sem desfoque.

### 2.12.0: a abertura nova deitada, o toque de entrada e o fim do clarão da bucha

- **Abertura nova, "Efeito Dominó"**, feita do zero para a tela deitada: madrugada, o boteco
  fechado e vazio. A gelada no balcão destampa sozinha, a tampinha voa e derruba a primeira pedra
  de uma fileira que atravessa o salão inteiro: o balcão, a escadinha de engradados, a mesa de
  lata, a outra escadinha e o chão de ladrilho, passando pela jukebox, pela sinuca, pelo gato que
  dormia no saco de juta (ele acorda e pula na geladeira) até o carretão gigante, que despenca no
  chão e acende o neon do BUXARIA. A câmera corre de lado atrás da onda; o som (o psssst da
  gelada, o tec-tec das pedras embalando, o surdo, o miado, a pancada e o zumbido do neon) é todo
  sintetizado e casado com a cena. Da segunda vez em diante tem PULAR.
- **Toque de entrada**: o jogo abre no gargalo de uma gelada ("TOQUE PARA ABRIR A GELADA"). O
  toque liga o som e, no celular, pede a tela cheia e trava a tela deitada. Onde o sistema não
  deixa travar (o Safari do iPhone), o aviso de GIRE O CELULAR cobre a tela e a abertura espera; o
  aviso ganhou o botão DEITAR A TELA para quem saiu da tela cheia.
- **Bucha na campanha**: a mesa não pisca mais de branco quando um carretão é deitado; a batida
  solta um punhado de faíscas em volta da pedra.

### 2.11.2: o fim da run, o Livro e o Caderno de Fiado deitados

- **Fim da run**: virou uma cena só, sem páginas. À esquerda, quem te nocauteou rindo atrás do
  balcão (ou o último chefe nocauteado, com o carimbo de K.O. e o prêmio final) e as pedras de
  TENTAR NOVAMENTE e MENU; no meio, a lousa da tentativa; à direita, a Conta do Boteco num quadro
  de letras de bar, com as melhorias para comprar ali mesmo. Perdeu, a sala esfria; ganhou, o
  dia raia pela janela.
- **Livro de Boteco**: o álbum de figurinhas de couro aberto na mesa, com as abas em cima. Na
  folha da esquerda as 12 figurinhas da página (as que faltam são só o quadrinho impresso com o
  número); na da direita a ficha da escolhida, sempre aberta, com a figurinha grande, a
  raridade, o efeito (ou a meta da conquista) e o carimbo COLADA / FALTA / TRANCADA. Os rivais
  ganharam o jeito de jogar e a fala de chegada.
- **Caderno de Fiado**: o caderno de espiral aberto, as duas folhas de uma vez e tudo sentado na
  pauta: os números grandes a lápis da carreira, a sua pedra mais jogada, a análise de dominó e o
  dossiê dos rivais com as fotos presas.
- Na roda (2 a 4), o relógio da vez foi para o alto à esquerda, o dorme e as pontas para o alto
  à direita, e as moedas saíram da tela (lá elas não compram nada).

### 2.11.1: a mesa online, o saguão, a pausa e o HUD da mesa

- **Na mesa deitada**, a tábua COMPRAR mora no canto de baixo à direita; a PASSAR VEZ só aparece
  em cima dela depois da compra. Os talismãs viraram nichos de madeira (os da bolsa da loja):
  os do rival ao lado da plaquinha do nome, os seus numa coluna na beirada da esquerda (4 vagas;
  5 com a Maleta do Trapaceiro ou o Bolso Fundo).
- **Mesa online**: a calçada em frente ao bar, de noite e com chuva, com o orelhão, a calçada de
  pedra portuguesa e o cavalete de giz onde se cria a mesa, se digita o código e se entra.
- **Saguão da roda**: o salão dos fundos visto de cima, a mesa de feltro com as cadeiras em
  volta e a folha das REGRAS DA CASA na mesinha de apoio.
- **Pausa**: o quadro de giz no meio da mesa escurecida, com as teclas em pedra de dominó.

### 2.11: as telas deitadas desenhadas do zero

- Cada tela deitada agora é uma cena inteira pintada para o 16:9, num palco fixo de 1000 × 450
  (`LandStage.jsx`) que cresce ou encolhe inteiro para caber: a composição é a mesma em qualquer
  celular, tablet ou computador, e a pintura tem sobra em volta (teto, chão e paredes) para as
  telas mais altas ou mais largas não mostrarem faixa preta.
- A luz é pintada (`art/lightPass.js`): a cena sai nas cores de verdade e a luz de cada lâmpada,
  neon, TV ou janela passa por cima, em degraus pontilhados. A placa, o neon e a tela da TV
  brilham por si.
- **Menu**: meia-noite no boteco. O letreiro do BUXARIA iluminado na parede, a mesa de dominó com
  o jogo correndo sob a lâmpada e o rival da sua run (ou o Tio Zé) sentado do outro lado,
  esperando; atrás dele a estante acesa, o neon do BOTECO, a TV no futebol e a chuva na janela.
  O menu são pedras de dominó (a de marfim é a principal); o Livro e o Caderno de Fiado ficam em
  cima da mesa, do seu lado.
- **Maletas**: o carrossel arrastável, uma maleta por vez sob o canhão de luz e as vizinhas no
  escuro; a ficha a giz no quadro, as fichas da dificuldade na tampa aberta e o INICIAR no balcão.
  As Peças Pretas esfriam a sala; as Prateadas acendem o inferno.
- **Mapa**: as três regiões são três folhas do caderno de fiado lado a lado na mesa (rolam de
  lado), e a comanda presa na prancheta mostra o que tem no nó escolhido, em letra escura.
- **Loja do Valtinho**, **Mercado Negro**, **Seu Tião** e os **imprevistos** ganharam cenários
  próprios: a estante de veludo e cortiça, o beco molhado com o forro do sobretudo, o porão com o
  facho da grade e o poste de luz com o lambe-lambe da escolha.
- A faixa preta embaixo da tela no iPhone: a altura do app agora é a da tela de verdade.

### 2.10: o jogo inteiro deitado (etapas 3 e 4)

- O jogo agora é todo de tela deitada (16:9). O APK e o app instalado abrem deitados; em pé,
  num celular, aparece o aviso para girar. A abertura continua em pé (no meio da tela) por
  enquanto.
- Cada tela foi reorganizada em duas colunas: o balcão das maletas (escolha e INICIAR à esquerda,
  a bancada à direita), o mapa (o caderno à esquerda, a região e a próxima mesa à direita), a
  loja (o Valtinho e a sua bolsa à esquerda, a estante à direita), o Mercado Negro, o Seu Tião,
  os imprevistos (a arte ao lado da história), a mesa online, o saguão da roda (as cadeiras ao
  lado das regras), a pausa, o Dono da Noite e o Livro de Boteco (6 nichos por prateleira).
- A roda de 2 a 4 deitada: todos sentados atrás da mesa, do tamanho do rival do duelo, na ordem
  da vez (o próximo à sua direita, o da frente no meio, o último à esquerda). Em cima de cada um,
  só a plaquinha do nome e a vida (acende na vez dele, com os segundos ao lado); a fala da
  jogada ("JOGOU 4|3", "PASSOU") sai embaixo da vida. Quem senta na ponta passa da beirada:
  o tampo esconde o que fica atrás dele e o corpo de fora some no escuro antes da bancada.
- A aula do Vô Juca deitada: a caixa no alto à esquerda, com o dorme à vista.

### 2.9: a mesa deitada com o rival sentado (etapa 2)

- Com a tela deitada (celular girado, tablet deitado, computador), a partida 1×1 (solo e duelo
  on-line) vira a cena do desenho de referência: a sala inteira (reboco verde, faixa de azulejo
  azul e creme, a prateleira das garrafas, as bancadas de madeira) e a mesa no meio, vista de
  cima e de frente, com a saia e os pés. Em pé, a partida continua como antes (até a etapa 4).
- O rival senta atrás da beirada de lá, em busto do tamanho de uma pessoa (pintado por código a
  partir do retrato de cada um: tronco, ombros, braços), respirando; treme e acende vermelho no
  golpe e se debruça na mesa quando bate. A lâmpada pende na frente dele. No duelo on-line, o
  outro jogador é uma silhueta, com a maleta dele no canto.
- As pedras do rival ficam pequenas, de pé e viradas em cima da beirada, na frente do peito dele;
  o ÚLTIMA PEDRA! vira um selo pulsando ao lado delas.
- No canto de cima à esquerda: o nome, os corações, o dinheiro e os talismãs dele; a fala sai da
  boca (até 180 px, com quebra). No de cima à direita: o dorme, a soma das pontas e o seu dinheiro.
- Embaixo: o seu leque no meio, as tábuas de madeira COMPRAR (com o preço) e PASSAR VEZ nas
  pontas e o MENU redondo no canto (pixel art pintada por código). As tábuas ficam sempre no lugar
  e só acendem quando são o caminho (as mesmas regras de antes).
- A mesa tem tamanho fixo e as pedras também: a corrente começa no meio do tampo, corre deitada
  até a beirada e lá vira 90° (no máximo 2 pedras na vertical) e volta em U; a ponta da direita
  vira para perto de você e a da esquerda para o lado de lá. Nada sai do tampo e nenhuma pedra
  se mexe quando outra é jogada (sem câmera andando).
- O voo da pedra achata junto na queda, do jeito que ela fica no tampo inclinado.
- O PWA e o APK passam a girar com o celular.

### 2.8: pedras novas com peso (etapa 1 da mesa deitada)

- As pedras no desenho novo: marfim limpo, cantos arredondados, contorno escuro, pips pretos
  maiores e cavados (nas duas metades, por cima da luz da lâmpada), o friso de ponta a ponta com
  o pino de latão no meio e 3–4 px de espessura com a lateral em degradê. Uma malha só para todas
  (`components/tileMaterials.js`): as comuns, as Peças Pretas e Prateadas, o verso e todas as
  aprimoradas (Ouro, Sanguinária, Camaleão, Chumbo, Fantasma, Âmbar, Obsidiana) têm a mesma
  geometria, o mesmo contorno, chanfro, espessura e pino; o material só troca a face (e o metal
  do pino: aço no Chumbo, brasa na Obsidiana, vidro no Camaleão e no Fantasma).
- Física com peso: a pedra jogada sobe mais (1,18×, a sombra no pano abre e clareia), cai em arco
  com gravidade e, ao tocar o feltro, achata (scaleY 0,92 por 40 ms) e volta elástica. Bucha (2 px)
  e pedra de 9+ pontos (1 px) fazem a corrente já jogada tremer, a onda saindo do pouso.
- A sombra das pedras vem da lâmpada pendurada no alto: cai para baixo e para o lado de fora.
- A mão: a pedra tocada sobe 16 px, cresce 8% e inclina um tico, com o tique seco de osso; com
  mouse, a jogável sobe um pouco ao passar o ponteiro; quando uma sai, as outras deslizam
  (`cubic-bezier(0.22, 1, 0.36, 1)`, por transform) até fechar o vão.
- O número dos múltiplos de 5 surge grande (1,45), cai com gravidade, quica duas vezes e solta
  faíscas no primeiro impacto; as moedas voam em parábola de verdade até o saldo, que pulsa.
- Próximas etapas (pedido de 07/11): a mesa deitada 16:9 com o rival sentado na cabeceira em busto
  novo, a roda de 4 com todos sentados em volta e o resto do jogo em paisagem.

### 2.7: duplas e tentos na roda

- Roda de 4 com DUPLAS (MODO no saguão): quem senta de frente joga junto (a 1ª e a 3ª cadeira
  contra a 2ª e a 4ª, e a vez alterna entre as duplas). Se você ou o seu parceiro bate, os dois
  vencem e a outra dupla inteira leva o dano; na tranca vence a dupla com a menor soma das duas
  mãos. A vida é da dupla (os dois sobem e descem juntos, inclusive a 3ª compra paga com
  coração). Se um parceiro cai (W.O.), o outro segue sozinho pela dupla. No saguão, a letra da
  dupla em cada cadeira; na mesa, o seu parceiro com "DUPLA" e o aro da cor dela, e o aviso de
  ÚLTIMA PEDRA só vale para quem joga contra. O pódio das duplas põe as duas fotos juntas.
- CONTAGEM por CORAÇÕES ou por TENTOS (em qualquer roda de 2 a 4): por tentos, ninguém sangra;
  cada rodada vencida, sozinho ou em dupla, vale 1 tento, uma tampinha amassada em pixel art
  (`art/tentoArt.js`, `TentoCap`) no lugar dos corações, e vence quem chegar primeiro à meta (3, 5
  ou 7). A 3ª compra do turno custa 1 tento. Embaixo do grito da rodada, quem pontuou ("+1 TENTO
  PARA A SUA DUPLA"); a tampinha cai quicando com o som de lata.
- Protocolo da roda 2: mesas de versões diferentes não sentam juntas.

### 2.6.1: mesa estável

- Sem a tela piscando preta: a causa era a película preta das falhas da lâmpada (`.room-flicker`)
  cobrindo a mesa inteira, a cada pedra que assentava (a 50%) e numa queda de luz a cada 7 s (até
  54%, quase meio segundo). Num teste de 40 s, 11% dos quadros saíam escurecidos; agora nenhum. A
  lâmpada continua balançando na pancada e o facho tremula de leve (no mínimo 78%), sem apagar.
- A mesa não repinta à toa: o dorme trocava de `<div>` para `<button>` a cada vez de jogar e
  remontava a pintura da pilha (20 remontagens em 40 s, agora 0); o `PixelCanvas` só troca o
  tamanho do canvas quando ele muda (o retrato do rival realocava o canvas ~10 vezes por segundo);
  a sombra da mesa saiu do `filter` (num plano em 3D ela era refeita a cada pedra). O feltro é
  `contain: layout paint size` (`.tableboard-viewport`) e as camadas que se mexem (as pedras, a
  lâmpada, a pilha) ficam na GPU o tempo todo.
- A serpente travada de verdade: no máximo 3 pedras seguidas na vertical, e a 4ª é obrigada a
  deitar (para o lado que tiver espaço), em qualquer situação (`boardLayout.turnsOnly`). Antes a
  trava só valia dentro da metade do ramo: num sorteio de 4.000 mesas, 1 ramo em 4 passava de 3,
  com até 10 pedras em coluna. E as pedras ficam presas abaixo da faixa do HUD (`.board-clip`):
  nada sobe na lâmpada, no balão ou no dorme.
- A mesa quase de frente: perspectiva de 800 px e 8° (antes 36°), sem o trapézio de pista de
  boliche; as pedras do fundo ficam quase do tamanho das de perto e a moldura de madeira aparece
  dos dois lados lá no alto. A faixa das pedras começa logo abaixo do HUD e desce até a sua mão.
- HUD: o aviso ÚLTIMA PEDRA! / ENCURRALADO! fica logo abaixo do card do rival, no alto (não cobre
  mais o meio da mesa); o balão do rival tem largura fixa (até 180 px, com quebra de linha) e para
  antes da lâmpada; o dorme virou um bloco só (a pilha e o número na mesma lousa), encostado à
  direita com 12 px de respiro da moldura de madeira.

### 2.6: a hora da batida

- A última pedra agora assenta de verdade: quando alguém bate (ou tranca), a mesa segura acesa
  por um instante com a pedra brilhando e o grito do golpe ("BATEU!", "NAS DUAS PONTAS!",
  "TRANCOU!"...), com o que aconteceu embaixo: a conta da tranca ("VOCÊ 22 × 29 JUVENAL"), o dano
  e em quem, o escudo do rival ou o "NINGUÉM SANGRA". Só depois vem o resto.
- Entre uma rodada e outra não tem mais tela de PRÓXIMA RODADA: as pedras da mesa e as que
  sobraram nas mãos varrem para o dorme (uma atrás da outra, girando em arco, com o som do osso),
  o dorme chacoalha embaralhando e reparte: as suas pedras saem dele para o leque e as do rival
  para a régua (`components/tableSweep.js`, cópias por cima da tela, só transform e opacidade).
  Vale no solo, no duelo 1×1 (você fica pronto sozinho; se o outro ainda não, aparece
  "ESPERANDO ...") e na roda de 2 a 4. Com animação reduzida, a mesa só limpa e reparte.
- A mesa vencida virou um placar de verdade (`MatchTally`): a polaroide do rival na lousa e, um
  por um, cada bônus que rendeu moeda na partida (múltiplos de 5, pedras de ouro, cada talismã, o
  prêmio da mesa com o bônus do rival e da maleta), com o tim subindo e o total enchendo; depois
  a cura, a tampinha e o saldo, e por fim o carimbo VENCIDO bate na foto (som seco, tremida e
  vibração). Tocar na lousa pula para o fim. As moedas de cada origem são anotadas durante a
  partida (`matchFx.earned`, `effects.recordEarning`); nada da conta mudou.
- Animações alinhadas: a pedra que você joga sai do leque no mesmo quadro em que a cópia começa a
  voar (o leque segura a vaga dela até lá), sem piscar na mesa antes da hora nem voltar para a mão
  por alguns milissegundos. A rodada nova monta as pedras com chave nova, então nada da mão velha
  é reaproveitado.

### 2.5: encurralado

- Quando um rival está por uma pedra (ou você no último coração), a mesa avisa: o coração bate
  de fundo (`sound.setHeartbeat`, tum-tum grave que fica abaixo dos efeitos e acima da música,
  com a trilha abaixando um pouco) e a borda da tela pulsa em vermelho no mesmo ritmo.
- Três níveis (`engine/danger.js`): PRESSÃO (rival com 2 pedras, ou você no último coração,
  66 bpm), ÚLTIMA PEDRA (rival com 1 pedra, 92 bpm) e ENCURRALADO (rival com 1 pedra e você com
  até 2 corações, ou seja, uma batida pode te derrubar, 124 bpm).
- Ao subir para ÚLTIMA PEDRA ou ENCURRALADO entra um aviso com o nome de quem pode bater e o
  celular vibra uma vez; a pedra que falta para ele brilha em vermelho na régua (ou na cadeira,
  na roda).
- Vale no solo, no duelo 1×1 e na roda de 2 a 4. Para com o menu aberto, no fim da rodada e na
  aula do Vô Juca. Só opacidade anima; com animação reduzida, a silhueta fica parada.

### 2.4: a roda online de 2 a 4

- No MESA ONLINE, além do DUELO 1×1, a RODA DE 2 A 4: quem abre recebe um código
  ("RODA-8B2KQ", ou o link com `?roda=`), os outros entram por ele e o saguão mostra a mesa vista
  de cima com as cadeiras, os rostos (retratos 64×64) e o PRONTO. O anfitrião escolhe as regras
  ali mesmo (cadeiras, quem a batida fere, corações, tempo) e completa as vazias com bots.
- `src/table/tableEngine.js`: o motor da mesa de N cadeiras, à parte do `gameReducer` (o solo e
  o duelo 1×1 não mudam). Mão de 7 com 2 ou 3 jogadores e de 6 com 4; a vez gira pela ordem das
  cadeiras; a batida fere os outros vivos (ou só a mão mais pesada); na tranca, a menor soma
  escapa; quem zera sai e o último vivo vence. `viewFor` monta o espelho de cada cadeira.
- `src/table/tableSession.js`: a rede em estrela pelo mesmo PeerJS do duelo. O anfitrião roda
  o motor, confere cada jogada e manda a cada um só a própria mão; joga pelos bots e, quando o
  relógio zera, pela cadeira da vez. Quem cai tem 60 s para voltar (o relógio joga por ele);
  depois é W.O. Se o anfitrião sai, a roda acaba.
- O HUD da mesa: `SeatBench` (uma cadeira por rival, na ordem de jogo, com a vez, o anel do
  cronômetro, os segundos, o balão da última jogada, o ping e o X de giz de quem saiu), o fim de
  cada rodada (todos tocam em PRÓXIMA RODADA, ou ela começa sozinha em 25 s) e o pódio.
- TREINAR COM BOTS: a mesma mesa sem internet. Nesta versão a roda é direto na mesa, sem loja
  e sem talismãs (eles entram quando cada efeito tiver a regra de alvo para vários rivais).

### 2.3: a abertura no modelo novo

- A mesma história e o mesmo tempo (os sons continuam batendo), mas desenhada com os pintores
  do jogo (`src/intro/sprites.jsx`):
  - na rua, o Seu Tião novo atrás do caixote vermelho, a moeda pintada e o Corvo de capuz na
    janela;
  - na cortina, a mão com volume, pintada em 2×;
  - no bar, o Valtinho, o retrato do Comendador e as polaroides novas, e o Tio Zé em 64×64
    (pisca, fala e ergue a bucha) com as pedras dele em pé;
  - a mesa com o feltro pintado, as pedras com espessura, o dorme da partida e o balão de
    papel da mesa;
  - no close da bucha, as pedras de osso com pontos cavados e o pino de latão, a mão
    repintada e o dorme estremecendo. Sem copo, cinzeiro e tampinhas.
- Os personagens são desenhados na resolução da tela (`cam.blitScaled` em `stage.js`), então
  o retrato de 64 não perde detalhe na grade da cena.
- Os SVGs antigos dos rivais saíram de vez do pacote (a abertura era a última a usar).

### 2.2: a Loja do Valtinho, o Mercado Negro e o Seu Tião repintados

- **Tudo pintado por código** (`art/shopPixels.js`, fundos no tamanho da tela pelo
  `PaintedBox.jsx`):
  - na Loja, o toldo desbotado e rasgado, a parede de azulejo encardido e a estante de madeira
    maciça em 2.5D (juntas, anéis de copo, gordura, marcas de faca);
  - no beco, o tijolo molhado com o vermelho do neon e o forro do sobretudo em cetim;
  - no porão do Seu Tião, o tijolo velho com os canos enferrujados e as teias.
- **Atendentes em 64×64:** o Valtinho fumando, o Seu Tião (barba branca, chapéu de feltro,
  lenço vermelho, casaco rasgado, moeda na mão) e o Corvo de capuz. Os três piscam, e o Corvo
  apaga os olhos vermelhos quando pisca.
- **Loja:**
  - Os talismãs ficam na almofada de veludo, com a sombra, o brilho da raridade e a fumaça do
    Cinzeiro.
  - As pedras de grife ficam presas com alfinete em bilhetes de papel pardo.
  - Os pacotes lacrados têm 128×128 e respiram, com as fagulhas douradas.
  - A Bolsa fica em nichos entalhados, ao lado do copo de couro dos dados e da placa
    rebitada.
- **Abertura do pacote em cena de cinema** (`PackOpening.jsx`):
  1. A vinheta escurece a tela e o pacote treme 400 ms com o papel ou a madeira rangendo.
  2. Ele rasga num clarão, com as lascas voando.
  3. As 3 opções sobem na aura da raridade.
  4. Ao escolher, a tranca de latão fecha, o escolhido desce em arco até a Bolsa e os outros
     viram cinza.
  - O sorteio e as chances não mudaram (semente da run).
- **Seu Tião:** as moedas saem da mão dele em arco até o SEU BOLSO, com o "tim" subindo e o
  número pulando. A fala dele fica num bilhete em cima do caixote.
- **Entradas animadas:**
  - Loja: o toldo desce, a luz pisca e acende, o Valtinho sobe e a mercadoria cai nas
    prateleiras, com o sininho da porta.
  - Beco: o neon acende falhando e o sobretudo abre.
  - Porão: a luz do teto pega, o caixote cai com poeira e o Seu Tião sobe atrás dele.

### 2.1: rostos novos, talismãs novos e o HUD do desenho

- **Retratos dos rivais em 64×64** (antes 40×40), pintados por código (`art/portraitPixels.js`,
  uma ficha por rival em `art/portraitSpecs.js`): rosto com volume e três tons de pele, luz de
  recorte, contorno, a parede de cada um atrás e o objeto de cada personagem (o botijão do
  Tonho, o taco do Baiano, a bola de cristal da Madama Sofia...). A foto enche a polaroide
  inteira (64 px no banco do rival), com os 4 humores e a boca falando.
- **Os 58 talismãs repintados em 32×32** (`art/relicPixels.js`): materiais com quatro tons e
  brilho (ouro, aço, vidro, osso, couro...), contorno colorido e a sombrinha no chão. O mítico
  ganha faísca e o necrótico, uma névoa roxa. Na partida eles flutuam e tremem quando disparam.
- **HUD do jogador como no desenho:** dica, leque, a fileira das fichas, vida no meio e o
  dinheiro embaixo dela, os dois pulsando devagar como LED. O menu fica no canto.
- **COMPRAR e PASSAR** só aparecem quando nada encaixa, e o PASSAR só depois de comprar 1 pedra.
- **Pedras com relevo:** a lateral tem espessura de verdade e os pontos são furos cavados.
- **Mesa limpa:** saíram o copo, o cinzeiro e as tampinhas de cima do feltro.
- **Falas inteiras:** a fala nova espera a atual terminar (antes cada jogada cortava a frase).
- Os SVGs antigos dos rivais e dos talismãs saíram do pacote: o `app.js` ficou menor.

### 2.0.1: a mesa até o pé da tela, sem barra de botões

- A mesa desce até o pé da tela e a sua mão fica deitada nela, em leque, logo acima da beirada
  de perto. As pedras do jogo não passam da faixa da mão (`TableBoard` reserva a altura que o
  `PlayerRack` mede), então nada vaza para fora da mesa.
- **Sem barra de botões:**
  - Jogar é tocar na pedra e depois na ponta da mesa. A vaga pontilhada é o alvo e a dica avisa.
  - Comprar é tocar no dorme. A lousinha dele mostra quanto custa a próxima compra e as 3
    compras do turno.
  - A ficha de COMPRAR só sobe, animada, quando nada encaixa. A de PASSAR só sobe quando não
    dá mais para comprar.
  - O passe estratégico (podendo jogar, pagando) virou um risco de giz discreto.
- **Pedras saindo do dorme:** na mão nova e em cada compra, a pedra sai do dorme virada, faz o
  arco, desvira de lado e assenta no leque com o estalo.
- **Pé da tela:** a vida fica grande no canto de baixo à esquerda, sem nada atrás (contorno
  preto e brilho vermelho; com 1 ou 2 corações ela pulsa). O dinheiro fica ao lado e o menu no
  canto direito. O botão de som saiu; o volume fica nas opções do menu.
- **Mesa e talismãs:** a soma das pontas (Σ) foi para uma lousinha embaixo do dorme, e os seus
  talismãs ficam soltos no feltro, acima do leque.
- **HUD do rival:** o nome fica entalhado numa plaquinha pendurada, com os corações e o dinheiro
  numa faixa escura. As pedras dele ficam em pé numa régua de madeira em cima da prateleira, que
  encolhe conforme ele joga.

### Mesa em perspectiva (`TableBoard.jsx`, `art/tablePixels.js`)

- O plano da mesa tomba 24° (`perspective` + `rotateX` no CSS, acelerado pela GPU). As pedras, as
  pontas e os toques continuam no mesmo plano.
- A mesa inteira é uma pintura só (`paintTablePlane`, uma passada direto no buffer):
  - **Aro de madeira:** grosso, com a quina boleada, veio, nós e meia-esquadria. Tem lascas,
    riscos, marcas de copo desbotadas, verniz gasto onde se apoia o cotovelo, um queimado, pregos
    de latão e os losangos de madrepérola.
  - **Tabela e feltro:** a tabela de feltro tem a sombra dela no pano. O feltro tem trama em
    sarja, manchas grandes, o miolo gasto pelas pedras, bebida derramada, marca de copo, queimado
    de cigarro, pó de giz, fiapos, poeira e a vinheta.
  - **Pintura:** o mogno e as cores de feltro de cada rival pintam outra mesa. O tamanho anda de
    8 em 8 pixels, para a barra do Safari não repintar a mesa.
- A frente da mesa (a saia) tem cantoneiras de latão. O cinzeiro de lata tem o cigarro aceso e a
  fumaça subindo; ao lado, o copo americano de cerveja com colarinho e suor.
- **Dorme:** quatro montinhos de pedras viradas, com o ébano por cima e o osso na lateral. Cada
  compra tira a pedra de cima do mais alto. O número fica a giz numa lousinha.
- **Ponta travada (Chumbo, Âmbar):** correntes de ferro em X com o cadeado de latão.
- **Pedras:** textura de osso gasto (`art/boneTexture.js`), com veio, poros, fio de rachadura e
  mancha de dedo, deslocada em cada pedra.

### HUD em pixel art (`art/uiPixels.js`)

As texturas são pintadas uma vez ao abrir o jogo e usadas pelo CSS como `border-image` de 9
fatias (`--px-*`; sem canvas, fica o HUD antigo):

- **Botões:** tábuas pesadas, de pinho, mel, vermelho descascando, latão ou apagadas com poeira.
  A letra é clara com contorno grosso, e o botão que você deve tocar pulsa em dourado.
- **Dica e soma:** a dica do meio é escrita a giz numa lousinha; a soma das pontas também.
- **Botões de ícone:** som e menu em chapa de ferro rebitada.
- **Cabeçalho:** o VOCÊ fica numa plaquinha de latão. O rival tem o nome, os corações e o
  dinheiro numa lousinha na parede, e o nome sai inteiro ("JUVENAL C.").
- **Mesa da mão:** a mão descansa numa bandeja de tábuas que repete sem emenda. As costas das
  pedras do rival são de ébano.

### Juice da partida (`components/juice.js`, `App.jsx`, `RoundOverlay.jsx`)

Tudo direto no DOM com a Web Animations API (só transform e opacidade):

- **Mão nova:** as pedras caem do centro da mesa, inclinadas, uma a cada 60 ms. Cada uma estala
  com o tom subindo, e o celular vibra em cascata.
- **Bucha:** a tela treme 3 px para os lados e a mesa dá um clarão. Soa a mão espalmada na
  fórmica (`playPalmSlap`) e o celular dá a vibração pesada.
- **Múltiplo de 5:** o número dourado gigante pula na pedra (escala 1,5 → 1,0). A chuva de
  moedas em pixel art, girando, voa até o contador, e ele pulsa quando a última chega.
- **Tranca:** tudo congela 100 ms (hitstop) e depois a mesa treme 6 px soltando faíscas, com a
  bigorna (`playSparks`).
- **Rodada vencida:** os corações do rival quebram um por um com o estalo de vidro
  (`playHeartBreak`), e depois vem a explosão de moedas (`playCoinBurst`).

### Maletas em 128×128 (`CaseCounter.jsx`, `MaletaPixel.jsx`, `art/casePixels.js`)

- As cinco maletas foram repintadas com casca própria e fechos, alça, cantoneiras e emblema:
  - Clássica: madeira marfim.
  - Bicheiro: couro de crocodilo.
  - Borracharia: borracha com sulco de pneu.
  - Trapaceiro: veludo roxo.
  - Seca: couro cru rachado de sol.
- **Tampa:** a tampa abre girando a partir da dobradiça (2.5D). O que vem dentro:
  - Clássica: pedras de osso.
  - Bicheiro: maços de notas, o dado e a tabela do bicho.
  - Borracharia: pedras de chumbo, chave de boca, remendo e parafusos.
  - Trapaceiro: cartas, fichas e o fundo falso.
  - Seca: cantil, charque e areia.
- **Dificuldade:** a escolha virou fichas presas na tira de elástico da tampa: osso (Brancas),
  ébano com latão (Pretas) e prata (Prateadas). Tocar dá o estalo de metal (`playTokenClick`).
  Em tela baixa as fichas voltam para o cabeçalho.
- As correntes e o cadeado das trancadas também são novos.

### Mapa no caderno de fiado (`CampaignMap.jsx`, `art/mapPixels.js`)

- **A folha:** a cena `map` virou a folha arrancada do caderno de fiado:
  - pautada, com a margem vermelha dupla, os furos rasgados da espiral e a beirada rasgada;
  - dobras, manchas de gordura, marcas de copo e fumaça encardindo as bordas;
  - rabiscos de caneta nas margens (contas riscadas, pauzinhos, coração, estrela).
- **Mesas comuns:** viraram tampinhas de cerveja amassadas, com o rival no miolo.
- **Chefe:** a polaroide tem fita crepe enrugada e dois grampos enferrujados.
- **Paradas:** cada uma tem a etiqueta de papel pardo em cima:
  - Loja: engradado de cerveja, que treme quando dá para ir.
  - [?]: beco com chuva caindo e neblina.
  - Seu Tião: pilha de moedas.
  - Mercado Negro: a porta de ferro com a luz vermelha.

### Tela inicial e Livro (`TitleScreen.jsx`, `CollectionBook.jsx`)

- **JOGAR:** a caixa é de madeira pintada, com cantoneiras de latão. As opções de dentro são
  placas de dominó de osso; o NOVO JOGO é de marfim dourado e a apagada fica empoeirada.
- **Garrafas:** o vidro da prateleira pisca quando o facho da lâmpada passa.
- **Livro:** cada figurinha fica num nicho de madeira com profundidade e a cor da raridade no chão
  do nicho. O que ainda não apareceu é uma silhueta escura com cadeado e poeira.

## Versão 1.5: o boteco em volta de tudo

### O cenário (`components/art/botecoScene.js`, `BotecoBackdrop.jsx`)

O boteco é pintado por código num buffer de pixels: 1 pixel do cenário para cada 2 px da tela, sem
imagem baixada. A mesma semente pinta sempre o mesmo boteco. A pintura acontece uma vez por tamanho
de tela, então o navegador só compõe uma imagem parada e não pesa no iPhone.

| Cena | Onde | O que tem |
| --- | --- | --- |
| `title` | tela inicial | azulejo encardido, quadro-negro, 3 prateleiras de garrafas e canecas, janela com chuva, rodapé de madeira e a mesa de feltro em perspectiva com pedras, ossos e o copo |
| `counter` | Balcão de Maletas | parede de tábua escura e o chão; a bancada de feltro é CSS (`.case-stage`) e acompanha o carrossel |
| `match` | atrás do rival | azulejo verde de boteco com a prateleira de garrafas e canecas |
| `wide` | laterais em tela larga | o bar continua para os lados (prateleiras, lâmpadas, mesa), desfocado e no escuro (`WideRoom.jsx`) |
| `map` | mapa | folha de papel de pão com fibras, dobras, marcas de copo e borda encardida |

Objetos soltos (`SceneProp`): copo americano, cinzeiro com cigarro aceso e tampinhas.

### Tela inicial e caixa JOGAR (`TitleScreen.jsx`)

- O logo BUXARIA ganhou a pele de madeira (`BuxariaLogo skin="wood"`) e o subtítulo a giz
  "DOMINÓ DE BOTECO · UM CONTRA UM".
- O livro e o caderno estão pregados numa tábua; a engrenagem, em outra.
- A chuva escorre na janela pintada e a poeira boia no facho da lâmpada.
- O JOGAR é uma caixa de madeira entalhada em cima da mesa, com fecho de latão. Tocar estala o
  fecho, a tampa sobe e o forro de veludo mostra as plaquinhas de osso: CONTINUAR, NOVO JOGO,
  MESA ONLINE, DESAFIOS e FECHAR.

### Balcão de Maletas (`CaseCounter.jsx`)

Título em dourado e, com a maleta aberta, o nome dela em neon com as Peças Brancas, Pretas e
Prateadas logo embaixo. As maletas repousam numa bancada de feltro com aro de madeira, com o
cinzeiro e o copo nos cantos. A vantagem, a semente e o INICIAR ficam num cartão de veludo.

### Mesa da partida (`TableBoard.jsx`, `RivalBench.jsx`, `PlayerRack.jsx`)

- O feltro tem um aro de madeira gasta de 11 px com a marca do copo; tampinhas, cinzeiro e copo
  ficam em cima do aro, por baixo das pedras.
- Atrás do rival aparece a parede de azulejo com a prateleira. O retrato vira polaroide presa
  com fita crepe.
- Ponta travada (Chumbo, Âmbar): correntes em X e o cadeado por cima do número.
- O balão do rival virou um bilhete de papel e quebra a linha em vez de cortar.
- A sua parte da mesa é a tábua da beirada; COMPRAR, JOGAR e PASSAR são tábuas pregadas.
- A mão chega em cascata, uma pedra a cada 70 ms, com um toque de pedra no feltro para cada uma.

#### A serpente (`engine/boardLayout.js`)

- Nenhuma subida passa de 3 pedras (`MAX_VERTICAL_CHAIN`); na 4ª a corrente deita.
- Correndo deitada, a dobra que sobe vem antes da que desce. Por isso a corrente comprida sobe
  em zigue-zague pela metade dela, em vez de fazer coluna alta.
- O mundo tem no mínimo 16 linhas. A câmera enquadra só as pedras, então o U baixo aparece maior.
- A faixa de cima do feltro (40 px) fica para o dorme e os selos: as pedras ficam abaixo dela.
- A mesa lotada continua inteira na tela: a câmera aceita até 22 px por unidade antes de enquadrar
  só as pontas.
- Testado em 2.349 mesas de rodadas simuladas: 0,34% tiveram uma pedra solta, contra 0,26% antes.

### Som e vibração (`engine/audioSynth.js`, `App.jsx`)

| Som | Quando |
| --- | --- |
| tapa seco na fórmica (`playTileSlam`) | toda pedra; a bucha bate mais grave, com tranco duplo no celular (35-20-40 ms) |
| combo (`playComboStep`) | cada múltiplo de 5 seguido do mesmo jogador sobe o tom ×1,12 (até 10 degraus); jogada sem 5 zera |
| cascata (`playDealTick`) | as 7 pedras da mão chegando no começo da rodada |
| estalo de coração (`playHeartBreak`) | no fim da rodada, um coração trincando por vez, a cada 180 ms |

Tudo passa pelo motor de som de sempre: o volume e o mudo valem para os sons novos.

### Livro de Boteco em álbum (`CollectionBook.jsx`)

Cada página é uma prateleira de 3 × 4 nichos com a cor da raridade na moldura e o "?" de giz no
que ainda não apareceu. Tocar num nicho sobe a ficha do item no rodapé: nome, raridade, efeito ou a
meta de conquista. As setas, ou arrastar para o lado, viram a página.

### Pacotes na Loja do Valtinho (`data/packs.js`, `engine/shop.js`)

Uma prateleira a mais na loja; a vitrine de 3 talismãs e 2 pedras continua igual. Você paga, o
pacote abre na hora e você escolhe 1 de 3. Dá para comprar um pacote de cada por visita. O sorteio
sai da semente da run, e reembaralhar não troca os pacotes.

| Pacote | Preço | O que vem |
| --- | --- | --- |
| Maço Paraguaio | $6 | talismãs: 65% comum, 25% raro, 8% lendário, 2% mítico |
| Saco de Pedras | $9 | pedras de grife em pedras comuns do seu baralho: 70% raras ou lendárias, 30% míticas |
| Engradado Jumbo | $12 | talismãs: 40% comum, 40% raro, 17% lendário, 3% mítico |

- Nunca vêm necróticos nem talismãs que você já tem. Os da vitrine também ficam de fora, enquanto
  houver outros.
- O pacote de talismã não abre com a bolsa cheia.
- Com o pacote aberto, a loja espera a escolha. O save guarda o pacote aberto.
- O Saco de Pedras foi para $9 porque, a $5, uma pedra mítica saía por um quarto do preço da vitrine.
- A mesa online não tem pacotes, porque as raridades lá são as da sala.

### Mapa em papel de pão (`CampaignMap.jsx`)

A teia fica desenhada numa folha de papel de embrulho, com a tinta de cada região por cima. Os
caminhos são de caneta esferográfica azul: tracejado no que dá para andar, cheio no que já foi
andado. As polaroides levam fita crepe amarelada e o nome da região é uma etiqueta escrita a lápis.
Quem já caiu leva um X de caneta vermelha.

## Versão 1.4: 10 rivais novos, 18 talismãs, 2 pedras e a teia sorteada

### Teia v3: elenco e chefes sorteados (`data/campaign.js`, `engine/campaignMap.js`)

Cada região tem uma lista de rivais (`pool`) e uma de chefes (`bosses`). A semente da run
escolhe quem senta em cada nó e qual chefe espera no topo (`mixSeed(seed, 'chefe-<região>')`),
então a mesma semente monta sempre a mesma teia.

| Região | Rivais | Chefes |
| --- | --- | --- |
| 1 | Tio Zé, Tonho, Baiano, Valdir, Dona Neide, **Juvenal Cobrador**, **Zeca Charreteiro** | Seu Arlindo ou **Genésio da Rifa** |
| 2 | Marcão, Serginho, Cida, Paulinho, Tião, **Marquinhos da Van**, **Nelsinho 71** | Beto Cigano, **Dama Soró** ou **Sargento Brandão** |
| 3 | Carlinhos, Bigode, Sofia, Fausto, Alemão, **Geraldo Coveiro** | Comendador, **Dona Odete** ou **Valtinho Renegado** |

- Runs guardadas na teia v1 ou v2 continuam com o elenco antigo (`MAP_VERSION` 3, `knownMapVersion`).
- O save foi para a versão 6 (lê 3 a 6) e guarda os reembaralhares grátis do Pé de Coelho.
- O Dono da Noite (nó 19) aparece depois de qualquer um dos 3 chefes finais, com 3+ Necróticos.

### Os rivais novos (`data/rivals.js`, retratos em `art/Rivals140.jsx`)

| Rival | Região | ♥ | Talismãs | Regra própria |
| --- | --- | --- | --- | --- |
| Juvenal Cobrador | 1 | 3 | Pires de Aperitivo | com mais de $15, o seu passe voluntário custa +$2 |
| Zeca Charreteiro | 1 | 4 | Caneca de Chopp | abre toda rodada com a bucha mais alta dele |
| Marquinhos da Van | 2 | 4 | Cinzeiro de Bar | o seu múltiplo de 5 rende $1 a menos ("SEM TROCO") |
| Nelsinho 71 | 2 | 4 | Borracha Escolar | as buchas dele valem 1 ponto a menos na tranca |
| Geraldo Coveiro | 3 | 5 | Chave de Fenda, Dedal | você não vê quantas pedras restam no dorme (COVA) |
| Genésio da Rifa (chefe) | 1 | 5 | Cinzeiro de Bar, Abridor de Lata | aposta num número por rodada: cada pedra sua com ele custa $1 (até $3) |
| Dama Soró (chefe) | 2 | 6 | Dado Viciado, Giz | cada pedra comum sua custa $1 (até $4 na rodada); bucha e grife não pagam |
| Sargento Brandão (chefe) | 2 | 6 | Cadeado, Pano de Chão | com pedra que encaixa, você não pode passar |
| Dona Odete (chefe final) | 3 | 8 | Dedal, Anel | a cada 4 vezes suas sem múltiplo de 5, $3 de juros (sem dinheiro, 1♥, nunca o último) |
| Valtinho Renegado (chefe final) | 3 | 7 | Dedal, Mão Grande | desliga 1 talismã seu (sorteado) a partida inteira |

- A regra de cada um aparece num selo no feltro (`rivalRuleBadge` em `engine/rivalInfo.js`),
  com o número da rifa, os juros e o talismã roubado ao vivo.
- Os 5 chefes novos têm entrada própria (`BossIntro.jsx`: globo da rifa, leques de paetê,
  sirene da ronda, carimbo de dívida e porta de aço) e trilha própria (`bossGenesio`,
  `bossSoro`, `bossBrandao`, `bossOdete`, `bossValtinho` em `engine/audioSynth.js`).
- Peças Pretas e Prateadas: todos têm carga própria (`HARD_LOADOUTS`, `INFERNO_LOADOUTS`).

### Os 18 talismãs novos (`data/relics.js`, arte em `art/RelicArt140.jsx`)

Todos saem por conquista (🔒 até liberar; a meta aparece no Livro de Boteco).

| Talismã | Raridade | Efeito | Como liberar |
| --- | --- | --- | --- |
| Pires de Aperitivo | Comum | começar a rodada com 2+ pedras leves (soma até 3): +$2 | bater uma rodada sem jogar pedra com 6 |
| Gilete no Colarinho | Comum | bucha sua em ponta ímpar: +$3 | 3 buchas em pontas ímpares na mesma partida |
| Bicarbonato de Sódio | Comum | 1x por partida: a próxima compra paga (em $ ou ♥) sai de graça | comprar 3 no mesmo turno, em 3 turnos da run |
| Cofrinho de Barro | Comum | múltiplo de 5 do rival: você leva metade do que ele faturou | sofrer 2 múltiplos de 5 numa rodada e vencer a partida |
| Prego Enferrujado | Comum | 1ª pedra com 0 da rodada: 1 pedra do rival à mostra (com o [0\|0], 2) | bater com o [0\|0] |
| Pé de Coelho Sarnento | Comum | cada batida que você toma vale 1 reembaralhar grátis na próxima loja (até 3) | sobreviver a 3 batidas ficando com 1♥ |
| Grampo de Cabelo | Raro | 1x por rodada: esconde uma bucha da mão no fundo do dorme (botão GRAMPO) | passar de propósito 3 vezes numa partida e vencer |
| Espátula de Gordura | Raro | cada pedra comprada na rodada: −3 na sua soma da tranca | vencer uma tranca por 1 ponto |
| Taco de Sinuca Lascado | Raro | pontas iguais depois da sua jogada: o rival não joga bucha na vez dele | pontas iguais 4 vezes numa partida |
| Óleo de Máquina Singer | Raro | a 2ª compra do turno sai de graça | comprar uma bucha, jogá-la no turno e vencer a rodada |
| Pacote de Tremoço | Raro | começar a rodada com mais de 45 pontos: +$4 | 3 rodadas com mais de 45 pontos (somando as runs) |
| Cadeado Enferrujado | Raro | vitória por tranca: +1 de dano | derrubar um chefe numa tranca |
| Chapa de Fogão a Lenha | Lendário | 1x por rodada: depois de uma bucha sua, se o rival comprar ou passar, 1 de dano | fazer o rival passar 4 vezes numa partida |
| Lupa de Joalheiro | Lendário | mostra quantas pedras de cada número o rival tem | 5 partidas vencidas nas Pretas ou Prateadas |
| Caneta de Lotérica Azul | Lendário | pontas somando 10 ou 12: $4 do bolso do rival para o seu | pontas somando 10 três vezes numa partida |
| Trena de Pedreiro | Lendário | tranca decidida por até 5 pontos (empate incluso) é sua e dá +1 de dano | empatar uma tranca |
| Ampulheta Rachada | Mítico | 1x por partida: o rival bateu, o tempo volta (a pedra volta, ele compra 2, a vez é sua) | vencer uma partida da Região 3 sem perder coração |
| Vela Preta Derretida | Necrótico | batida com [0\|0] ou [6\|6] dá 4 de dano; você senta com até 1♥ a menos | derrubar um rival batendo com [0\|0] ou [6\|6] com 1♥ |

- Ficaram de fora por quebrar o jogo: Ferradura, Mão de Glória e Mercúrio Líquido.
- No online saem também a Lupa, o Taco, a Ampulheta e o Pé de Coelho (`PVP_BANNED_RELICS`).
  O Grampo funciona no duelo (protocolo 3).

### Duas pedras de grife (`data/enhancedTiles.js`, visual em `index.css`)

| Pedra | Raridade | Visual | Efeito |
| --- | --- | --- | --- |
| Âmbar Fóssil | Raro ($7) | resina cor de mel com um inseto e bolhas presos | trava a ponta onde entrou: o rival não usa na vez dele, e você também não na sua seguinte |
| Obsidiana Vulcânica | Raro ($9) | vidro vulcânico preto espelhado, brilho furta-cor, pontos de brasa | vale −5 na contagem da tranca (na sua mão ou na mesa, se foi você quem jogou) |

### Nomes que se repetiam

- Cinzeiro Cheio de Bitucas virou **Lanterna do Vigia** e o Espelho de Banheiro Trincado virou
  **Papel Carbono Amassado**: mesmo efeito, arte nova. Os ids no código não mudaram
  (`cinzeiroBitucas`, `espelhoBanheiro`), então saves e conquistas continuam valendo.
- Madame Soró saiu como **Dama Soró** e o Tião Cobrador como **Juvenal Cobrador**.

### Equilíbrio (150 duelos simulados por chefe, jogador sem talismãs; vitória do jogador)

| Chefe | Normal | Pretas | Prateadas |
| --- | --- | --- | --- |
| Seu Arlindo / Genésio | 44% / 48% | 21% / 32% | 25% / 18% |
| Beto / Soró / Brandão | 17% / 28% / 31% | 12% / 17% / 15% | 14% / 23% / 9% |
| Comendador / Odete / Valtinho | 4% / 5% / 7% | 7% / 2% / 2% | 3% / 3% / 5% |

- Genésio estava com 24% no normal (o Truco Marcado dele tirava coração demais para a
  Região 1). Agora tem o Abridor de Lata, e a rifa cobra $1 até $3.
- O Brandão tinha 5% por causa do Dedal. Trocou pelo Cadeado Enferrujado.
- O Valtinho estava fácil demais para um chefe final (33%, ou 51% contra um jogador com 4
  talismãs, contra 11% e 17% dos outros dois). Ganhou o Dedal no lugar do Anel.
- Os talismãs novos ficam entre −7 e +19 pontos de vitória contra rivais da Região 2. A
  referência mais forte do jogo continua sendo o Dedal antigo, com +34.

## Versão 1.3: a mesa online rápida (Loja → Mercado Negro → Duelo)

A partida online ficou curta: em vez da teia inteira, uma rota de três paradas, igual para os
dois e cada um no seu ritmo.

1. **Loja do Valtinho:** a run já começa nela, com as moedas da mesa. As vitrines saem iguais
   nos dois aparelhos (a semente é de quem criou a mesa). SEGUIR PARA O MERCADO NEGRO.
2. **Mercado Negro:** os Necróticos. PRONTO PARA O DUELO fecha o baralho (o outro fica sabendo).
3. **Duelo:** quando os dois fecham o baralho. Vale até alguém zerar; quem vencer é **O Dono da
   Noite** e a partida acaba. A última rodada fica na mesa até o FIM DA NOITE.

- **Configurar a mesa (só quem cria, na hora de criar):** CRIAR MESA CLANDESTINA abre o painel e
  ABRIR A MESA gera o ID. Moedas de cada um ($50 · **$100** · $150 · $200 · $300), corações no
  duelo (3 · **5** · 7 · 9), talismãs na loja (**todas** as raridades · só comuns · raros e acima
  · lendários e acima) e tempo por jogada (15 · **30** · 45 · 60 s). Em negrito, o padrão; a
  última escolha fica guardada no aparelho. Quem entra vê a configuração no Balcão de Maletas,
  antes de escolher. Código: `src/data/pvpRoom.js`.
- **Talismãs:** a Carteira Recheada também saiu do online (com $100 na mão ela dava +6 de dano
  por batida e zerava o outro de uma vez), junto com os que só servem contra a IA.
- **Protocolo 2:** o HELLO de quem criou leva a configuração e o RUN_START também. Versões
  diferentes não se misturam: os dois lados recebem o aviso para atualizar. Mesas guardadas da
  rota antiga não voltam.
- O mapa do solo voltou a ser só do solo (a teia não tem mais nada do online).

## Versão 1.2: a mesa online (um contra um, sala privada)

(Histórico: na 1.3, acima, a teia espelhada, as mesas de uma rodada, o prêmio por mesa e os 7
corações deram lugar à rota curta e à configuração da mesa. A rede, o lobby, as mensagens, o
cronômetro, as quedas e a política de privacidade seguem como descrito aqui.)

O modo online entrou no jogo principal: **JOGAR → JOGAR ONLINE**, duas pessoas de verdade numa
sala privada com ID. Funciona no site (GitHub Pages) e no APK, e um joga com o outro. O jogo solo
continua igual e o código novo mora em `src/pvp/`.

- **Rede P2P (PeerJS / WebRTC DataChannel):** a partida passa direto de um aparelho para o
  outro; o servidor público e gratuito do PeerJS (0.peerjs.com) só apresenta os dois. O PeerJS
  1.5.4 vem junto do jogo (`public/vendor/`, compilado do código-fonte oficial, licenças ao lado)
  e só carrega quando alguém abre a mesa online. Páginas que bloqueiam conexão direta (prévias em
  iframe isolado, como um artifact) mostram o aviso e o endereço do site.
- **Lobby (`LobbyView.jsx`):** CRIAR MESA CLANDESTINA gera o ID (`MESA-` + 5 letras e números
  legíveis, sem 0/O/1/I/L), mostra "Esperando oponente sentar à mesa..." e o COPIAR LINK/ID; no
  site, o link `.../domin-jogo/?mesa=XXXXX` abre o lobby já preenchido (no APK vai só o ID).
  SENTAR EM UMA MESA tem o campo com máscara e o PUXAR CADEIRA (CONECTAR). No canto, o
  indicador: verde sincronizado (com o ping), vermelho conexão perdida.
- **Mensagens (JSON, conferidas antes de usar, `protocol.js`):** `HANDSHAKE` (nome, maleta,
  baralho inicial), `PLAY_TILE`, `PASS_TURN`, `BUY_TILE`, `SHOP_FINISH`, `ROUND_RESULT`, mais
  as de controle (`HELLO`, `RUN_START`, `STATUS`, `DUEL_READY`, `DUEL_STATE`, `PING`/`PONG`,
  `SYNC`, `GAME_OVER`...). Quem criou a mesa roda as regras do duelo (o mesmo reducer do solo)
  e manda o estado; quem entrou manda as jogadas e vê o espelho, com a mão do outro e o dorme
  escondidos. Versões diferentes do protocolo não se misturam (o lobby avisa para atualizar).
- **A teia espelhada:** a semente vem de quem criou a mesa, então o mapa é o mesmo para os
  dois; cada um escolhe o caminho e faz loja, Mercado Negro e eventos [?] no próprio ritmo. Sair
  da loja ou do beco é o **PRONTO PARA O DUELO** (o outro fica sabendo).
- **Duelos de verdade:** toda mesa (comum ou chefe) é contra o outro jogador; não existe IA. O
  topo mostra o nome, a maleta, os corações e os talismãs reais dele. Quem chega primeiro numa
  mesa espera o outro chegar na dele. Cada mesa vale uma rodada: quem bater ou vencer na tranca
  tira coração do outro (as regras de dano do solo). Vencer paga $8 ($16 na Maleta Seca) e +1♥;
  na mesa de chefe, +$4 e cura tudo; quem perde leva $3.
- **Fim da noite:** quem termina a teia espera e joga as mesas que o outro ainda tem; com os
  dois no fim, a mesa final vale até alguém zerar. O sobrevivente é **O Dono da Noite**.
- **Cronômetro e quedas:** 30 s por jogada (esgotou, o jogo joga sozinho). Se alguém fecha a
  aba ou cai a conexão, aparece a contagem de 60 s; sem volta, W.O. para quem ficou. Recarregar
  a página no meio da partida volta para a mesma mesa (o jogo abre direto nela, sem a abertura).
- **Equilíbrio:** 7 corações para cada um, Peças Brancas, sem as melhorias da Conta do Boteco,
  todas as maletas e talismãs liberados, menos os que só fazem sentido contra a IA (Relógio
  Quebrado, Óculos Fundo de Garrafa e Dedo de Cadáver Amarrado). Barbante, Giz e Canivete valem
  para os dois lados; a Maleta do Bicheiro dá 1 pedra de grife a mais para o adversário.
- **Separado do solo:** a mesa online não mexe no save da run, nas conquistas, no Caderno de
  Fiado nem nas maletas liberadas; ela guarda só o apelido e a mesa em andamento
  (`buxaria:pvp:*`).
- **Política de Privacidade:** novo item 3, "Mesa Online (opcional)": o que viaja entre os dois
  aparelhos, o servidor do PeerJS e o endereço IP (páginas regeneradas com
  `node scripts/privacy-page.mjs`). Ao enviar para a Play, revise a Segurança dos dados na
  Play Console com isso.
- **Correção da abertura:** tocar na tela no meio da abertura (para ligar o som) dava erro e a
  cena ficava muda; o PULAR não deixa mais o som da cena voltar.
- **Testes:** `src/pvp/__tests__/` (protocolo, espelho, duelo, partidas inteiras entre dois
  robôs numa rede de mentira, queda e volta, W.O., página recarregada, cronômetro).

## Versão 1.1: a abertura e o Dono da Noite em pixel art

- **Abertura no jogo:** a cena da rua → boteco → bucha → logo (pixel art, 180x320 ampliado sem
  suavizar) roda toda vez que o jogo abre. Na primeira vez ela é inteira; daí em diante aparece o
  **PULAR**. O logo e a lâmpada da abertura pousam exatamente onde estão na tela inicial, e a
  trilha do menu entra na batida do logo. No Android o som toca sem esperar um toque
  (`MainActivity`); no navegador, se ele segurar o áudio, a abertura avisa que um toque liga.
  Código em `src/intro/`.
- **O Dono da Noite:** a entrada do chefe secreto (luz falhando, breu, estrobo, círculo de runas,
  olhos, revelação) agora é desenhada em pixel art num canvas (`components/secretPixel.js`), nas
  mesmas fases e com o mesmo som de antes. Em tela deitada (PC) o pixel continua quadrado.
- **Varredura de bugs:** robôs jogando milhares de runs e duelos (todos os rivais, modos,
  maletas, talismãs e pedras de grife) conferindo as regras a cada jogada (28 pedras, corações,
  moedas, vez), gravar/CONTINUAR no meio das runs, e todas as telas em vários celulares (scroll,
  botões cortados). Corrigido:
  - a trilha do menu tocava por baixo da abertura desde o primeiro segundo;
  - as animações reduzidas (Opções) não valiam para a abertura na hora de abrir o jogo;
  - a entrada do Dono da Noite esticava o desenho em tela deitada.

## Versão 1.0: pronto para a Google Play

- **App Bundle de produção:** o workflow novo `build-android.yml` gera o `app-release.aab`
  assinado com a chave de upload (segredos do repositório), para a Play Console. Detalhes, a
  chave e os segredos em "Publicar na Google Play", mais acima.
- **Pacote oficial:** `com.buxaria.game` ("Buxaria"). Os APKs de teste continuam
  `com.buxaria.domino` e `.dev`, assinados com a chave fixa, e instalam ao lado do app da loja.
- **Android 16 (API 36):** a Play exige esse alvo desde 31/08/2026, então os dois workflows
  passaram para o Capacitor 8 (JDK 21, Node 22, Android mínimo 7). Bordas: o jogo já usava as
  margens seguras da tela (`env(safe-area-inset-*)`) e o Capacitor 8 cuida do resto no modo
  `css`. A trava em retrato vale também em tela grande no Android 16.
- **Permissões:** só `INTERNET` (o WebView do Capacitor precisa) e `VIBRATE`, que faltava: a
  opção de vibração do jogo agora funciona no Android. ID de publicidade, estado da rede,
  câmera, microfone, localização, contatos, armazenamento e notificações são removidos
  explicitamente, caso alguma biblioteca tente incluir.
- `scripts/prepare-android.mjs` concentra o ajuste do projeto Android (tela cheia, retrato,
  permissões, versão) que antes era repetido no workflow.

## Patch 0.9.7: Política de Privacidade (Google Play e LGPD)

- **Página pública:** `public/privacy.html` (e a mesma em `public/privacidade/`), servida junto
  do jogo no GitHub Pages: `https://gvsmodenezzi123-ui.github.io/domin-jogo/privacy.html`
  (também `.../domin-jogo/privacidade/`). Esse é o endereço para o campo da Google Play Console.
  HTML estático, leve, sem script nem recurso externo, fundo `#121212` e texto `#e0e0e0`.
- **O texto** mora em `src/data/privacy.js`; `node scripts/privacy-page.mjs` gera as duas páginas
  a partir dele (o teste confere que página e jogo dizem a mesma coisa, palavra por palavra).
- **No jogo:** Opções → **POLÍTICA DE PRIVACIDADE** (discreto, no pé), na tela inicial e na
  pausa. Abre o texto em páginas, sem scroll, com o endereço público no fim e VOLTAR ÀS OPÇÕES.
- **Service worker:** navegar até outra página do site (a política) não substitui mais o jogo
  guardado para jogar offline; cada página fica com o próprio endereço no cache.
- Conferido para a declaração: o jogo não faz nenhuma chamada de rede e o APK só declara a
  permissão `INTERNET` (normal, concedida sem pedir), que o Capacitor inclui por padrão.

## Patch 0.9.6: tampinhas mais raras, Conta do Boteco mais barata

- **Tampinhas Douradas:** agora só **1 por run, e só se a run for vencida** (derrotar o
  Comendador, ou O Dono da Noite no final secreto). Mesa comum, chefe de região e desafio não dão
  mais tampinha; perder a run não dá nenhuma.
- **A Conta do Boteco:** cada melhoria custa **1 tampinha** (Copo Americano, Amizade com o
  Valtinho, Fiado de Rua); o **Bolso Fundo**, que abre o 5º espaço de talismã, custa **2**.
- Desafios: o prêmio é a moldura (a tampinha é a da run vencida). As tampinhas que já estavam no
  aparelho continuam lá.

## Patch 0.9.5: a partida de treino com o Vô Juca

### O professor (`data/rivals.js` → `TUTOR`, `components/art/TutorArt.jsx`)
- **Vô Juca, o Professor do Boteco:** personagem novo, só do treino. Boina de tweed, óculos
  redondos, bigode branco, lápis atrás da orelha, gravata borboleta e colete de tricô; retrato
  40x40 com os 4 humores e a boca que fala, voz própria (rápida, para a aula não arrastar) e
  feltro verde de sinuca. Fica fora da galeria, da teia, do Livro de Boteco e das conquistas.

### Quando aparece
- Quem abre o jogo pela primeira vez e toca em **NOVO JOGO** senta direto na mesa do Vô Juca
  (o Balcão de Maletas fica para as próximas runs). No fim do treino o jogador vai para o
  **mapa de uma run de verdade** (Maleta Clássica, Peças Brancas, semente sorteada).
- Quem já jogava antes desta versão (tem carreira, tampinhas, run salva ou Livro de Boteco) não
  é jogado de volta para o treino: dá para rever nas **Opções → REVER O TREINO**. Revendo, o fim
  (ou o PULAR) volta para o menu e a run salva não é tocada.
- **PULAR O TREINO** no cartão de abertura e **PULAR TREINO** na caixa da aula. Sair pelo menu no
  meio do treino: o próximo NOVO JOGO começa o treino de novo. O painel DEV tem o botão para
  pedir o treino de novo no próximo NOVO JOGO.

### A aula (`data/tutorial.js`, `engine/tutorial.js`, `components/TutorialCoach.jsx`)
- Partida toda encenada, em duas rodadas com mãos e dorme fixos (nada sai da semente) e as
  jogadas do Vô Juca no roteiro. A mesa só aceita a jogada que o passo pede (a pedra certa
  acende, os outros botões ficam apagados); a ponta errada não joga e ele corrige.
- **Rodada 1:** quem tem a bucha mais alta abre; encaixar no número da ponta; múltiplo de 5 paga
  $3 (e paga para ele também); sem pedra que sirva, comprar no dorme (1ª grátis, 2ª $3, 3ª um
  coração) e quando passar sai de graça ou custa $3; pedra que serve nas duas pontas: escolher o
  lado que fecha 10; bater com a última pedra (batida simples: 1 coração). Depois ele explica as
  batidas que doem mais (bucha 2, nas duas pontas 2, cruzada 3) e a tranca.
- **Intervalo:** de presente, a **Caneca de Chopp** entra na hotbar: para que servem os
  talismãs, segurar o dedo para ler o efeito, onde se compra.
- **Rodada 2:** quem bateu abre com a pedra que quiser (abre fechando 5), a bucha com a Caneca
  dá a vez de novo (o talismã pisca), o combo fecha 10 e a batida de bucha tira os 2 corações
  que restam. Depois: "daqui pra frente é com você".
- Na tela: a caixa de fala presa no alto, no lugar do banco do rival (o banco ganha uma faixa a
  mais para a caixa caber sem cobrir a mesa), com o retrato, os corações dele e a fala digitada
  letra a letra (tocar completa a frase, vira a página e segue); a letra encolhe sozinha para
  caber; as pedras citadas viram pedrinhas no texto. Um anel dourado pulsando mostra o que ele
  está apontando (a pedra, o botão da ponta certa, o COMPRAR, os corações, as moedas, o dorme, o
  talismã). Cartões no meio da tela na abertura e no fim (COMEÇAR A RUN). Sem scroll.
- O treino não vale prêmio, tampinha, save, carreira, lousa nem conquista.

## Patch 0.9.4: regras de mesa, eventos [?] no mapa e a mesa mais leve no iPhone

### Regras de Mesa (`data/tableModifiers.js`)
Algumas mesas comuns do mapa (~40%, nunca a 1ª da run nem chefe) vêm com uma regra do clima do
boteco, que vale a partida inteira:
- **Mesa Úmida / Copo Derramado:** a 1ª pedra sua em cada rodada soma +1 ponto livre na soma das
  pontas, para o múltiplo de 5 (nunca atrapalha: um múltiplo de verdade continua valendo).
- **Fumaça Densa:** o dorme some da tela (pilha e número viram fumaça) e a compra paga em moedas
  sobe para $4.
- **Aposta Alta / Clima Pesado:** a 1ª batida da partida (de quem bater primeiro) dói em dobro
  (2 na simples, 4 na bucha) e o passe voluntário custa $5.
- **Mesa Desnivelada:** a 1ª pedra de cada ponta tem de deixar número par na esquerda e ímpar na
  direita; depois, dominó normal. A IA e o "sem jogadas" seguem a mesma regra.
- **Rádio Ligado no Máximo:** múltiplo de 5 paga $5 (para os dois lados) e a batida de bucha
  perde o dano dobrado.
- No mapa: selo de cera âmbar com o ícone da regra na polaroid do rival; ao tocar no nó, o
  banner âmbar com o nome e a regra. Na mesa: o lacre no canto de cima do feltro (tocar abre o
  lembrete) e o aviso "REGRA DA MESA" quando a partida começa.

### Eventos de dilema (`data/encounters.js`, `engine/encounters.js`, `EncounterModal.jsx`)
- Nós "[?]" nos andares 2 a 5: 1 na região 1, 1 ou 2 nas outras. Ao entrar, o beco à meia-luz
  com duas linhas de cena e exatamente duas escolhas:
  - **O Bêbado do Fundo do Bar:** a bucha [6|6] de Rubi entra no seu baralho, mas custa 1
    coração máximo até o fim da run (ou empurra o velho e segue ileso).
  - **Batida Policial Noturna:** $5 de propina, ou esconder a banca (60% ileso, 40% perde 1
    talismã confiscado).
  - **Aposta de Esquina:** aposta $3 (50%: voltam $7; 50%: perde os $3) ou ignora.
  - **Engradado Esquecido no Beco:** +$4 com 30% de corte (1 coração, nunca o último) ou deixa.
- O desfecho sai da semente da run e do nó (sair e voltar dá no mesmo), aplica na hora, toca o
  som e o VOLTAR AO MAPA sai com o corte de cena. Escolher já conta o nó como feito.

### Teia v2, sementes e saves
- As runs novas usam a teia v2 (com os eventos e as regras). A v1 continua gerando exatamente o
  mapa de antes (conferido em 2000 sementes), então quem tem run salva do 0.9.3 continua nela.
- Save versão 5: guarda a versão da teia e as cicatrizes (corações máximos perdidos para o
  Bêbado). Saves 3 e 4 continuam valendo.

### Mesa mais leve (quedas de quadro no Safari iOS)
- A luz das pedras parou de seguir o balanço da lâmpada a ~15 vezes por segundo (cada mudança
  repintava sombra e brilho das pedras). Agora fica parada no ponto de repouso da lâmpada e só é
  recalculada quando entra ou sai pedra; o facho e a mancha continuam balançando (na GPU).
- Nenhum filter pesado na mesa nem no leque: a bucha atravessada, a pedra escurecida, o clarão
  da pedra que entra e as pedras flutuando trocaram drop-shadow/brightness por sombra própria,
  película e camada de opacidade (todos os drop-shadow da mesa ficaram em até 4 px).
- O feltro é uma camada isolada (`contain: layout paint`, `translateZ(0)`, `will-change`).
- `React.memo` das pedras compara o que elas mostram (valores, material, estilo): as pedras
  paradas da corrente não redesenham a cada jogada. Brilho e material animado continuam só na
  pedra erguida e nas duas pontas.
- O áudio já soltava (`.disconnect()`) cada nó no fim da nota; a batida de pedra termina e solta
  tudo em até ~110 ms (teste novo).
- Medido no Chromium com a CPU freada 4× (imitando celular), numa partida: mesa parada com 3
  pinturas em 6 s (antes 229); jogando, de ~51 para ~55 quadros por segundo, com metade dos
  quadros travados e 4× menos pintura. Com freio 6×: de 36 para 49 quadros por segundo. Em
  iPhone de verdade não deu para medir daqui.

## Patch 0.9.3: tudo cabe na tela, maletas em carrossel e o pesadelo do Balcão

### Sem scroll (só o mapa rola)
- Nenhuma tela rola mais, a não ser o mapa da campanha (que continua rolando para você ver até
  onde a teia vai). O painel DEV também rola, mas só existe no APK de testes.
- O que não cabe vira **páginas** (`PagedBlocks.jsx` + `pagePack.js`): o conteúdo é repartido
  pela altura que sobra; embaixo aparecem as setas de pixel e as bolinhas, e arrastar para o
  lado também vira a folha (som de papel, `playPageTurn`). Se tudo cabe, não aparece barra.
  Bloco maior que uma página inteira encolhe para caber; título de parte nunca fica sozinho
  no pé da folha.
- Em páginas: o Livro de Boteco (cada fita), o Caderno de Fiado, os créditos, os desafios, as
  opções e o **fim da run**: a lousa da tentativa e a Conta do Boteco viram folhas, com
  TENTAR NOVAMENTE e MENU fixos embaixo. O cabeçalho do nocaute ficou de lado (rival e texto
  lado a lado) para a lousa caber já na primeira folha.
- Loja do Valtinho, Mercado Negro e Seu Tião: o palco de cima (parede, beco) cede espaço em
  tela baixa e o resto aperta um pouco; se ainda assim passar, a cena inteira encolhe para
  caber (`useFitScale.js`). Pausa e resultado da rodada também não rolam.
- Auditoria em 360×640, 375×667, 360×780, 390×844 e 412×915 (todas as telas, sem nada rolando
  e sem botão cortado).

### Balcão de Maletas em carrossel
- As maletas aparecem uma por vez, grandes no meio, com as vizinhas menores dos lados.
  **Arraste para o lado** para ver as outras (a maleta segue o dedo e assenta na mais perto),
  ou use as setas e bolinhas logo abaixo. Tocar na do meio abre a maleta (como antes); tocar
  numa vizinha traz ela para o meio. Trancada: a meta aparece direto no cartão.
- Com uma maleta aberta, a lâmpada sobe e o carrossel encolhe: cartão, dificuldade (agora em
  três colunas), semente e INICIAR cabem inteiros na tela.

### O pesadelo da dificuldade
- **Peças Pretas** (difícil): a luz da lâmpada esfria, a sombra fecha em azul de madrugada e
  um zumbido grave incha por baixo (`playDread(1)`).
- **Peças Prateadas** (Modo Inferno): o balcão fica vermelho de brasa, o canto pulsa como um
  coração, sobem fagulhas e o coração bate no escuro (`playDread(2)`). O INICIAR fica
  vermelho nas duas.

### Correção
- Com os EFEITOS em 0% nas opções, dois sons (o sino da pedra de cristal e os acordes de metais) tentavam
  uma rampa exponencial até zero e davam erro no console. Agora não.

## Patch 0.9.2: sementes e a lousa da tentativa

### Motor de sementes (`engine/seedEngine.js`)

- **PRNG Mulberry32** leve e sem dependências: `generateRandomSeed()` (6 caracteres
  maiúsculos em dois grupos, ex.: `BUX-9K2`, sem 0/O/1/I), `initPRNG(semente)` (texto →
  hash de 32 bits), `random()`, `randomRange(min, max)`, `randomInt` e `shuffle(array, chave)`.
- **Uma run inteira sai da semente:** a teia de caminhos e o elenco de cada região, a vitrine
  da Loja Clandestina, o Mercado Negro, o dinheiro do Seu Tião e os sorteios dos talismãs já
  saíam do número da semente. Agora usam este motor (é o mesmo Mulberry32 e o mesmo
  `mixSeed` de antes, então runs e saves antigos não mudam). O embaralhamento das 28 pedras
  de cada rodada também passou a sair dela, numa sequência própria por nó, rival e rodada.
  Mesma semente + mesmas escolhas = mesmas mesas, mesmas mãos e mesmos itens.
- **Balcão:** campo **SEMENTE (OPCIONAL)** embaixo das peças. Em branco, o jogo sorteia uma
  semente nova; colando uma, a run sai igual. Com ou sem hífen, maiúscula ou minúscula, é a
  mesma semente.
- **Pausa e fim da run:** a semente no canto com o botão **COPIAR SEMENTE**
  (`navigator.clipboard`, com "COPIADA!" na hora). Runs salvas antes do 0.9.2 aparecem como
  `#número`, e colar `#número` repete aquela run.
- O save guarda a semente em texto (`seedCode`).

### Estatísticas da tentativa (`engine/runStats.js`)

Coletor em memória (com uma cópia no aparelho, `buxaria:run_stats`, para o CONTINUAR não
perder a conta), alimentado pelos eventos da mesa: `doublePlays`, `mugginsHit`,
`mugginsGoldEarned`, `trancaWins`, `trancaLosses`, `biggestRivalDamage` (o rival que mais te
tirou corações; o que você paga comprando com coração ou com Dado de Osso/Cálice não conta) e
`tampinhasCollected`.

### A lousa do fim (`RunSummaryBoard.jsx`, `GameOverModal.jsx`, `VictoryModal.jsx`)

Quadro-negro de bar em moldura de madeira, escrito a giz, com rabiscos de contagem e uma
pedrinha desenhada, e a canaleta com os tocos de giz e o apagador:

- **Cabeçalho:** "TENTATIVA CONCLUÍDA" ou "NOCAUTEADO POR [RIVAL]", e a semente com o botão
  de copiar.
- **Placar:** Buchas Jogadas, Múltiplos de 5 Fechados (+$ ganhos), Desempenho em Trancas
  (Vitórias | Derrotas), Maior Algoz e Tampinhas de Boteco Conquistadas, mais a ficha curta
  (mesas, região, modo e maleta).
- **COPIAR RESUMO** copia o texto da run para mandar numa conversa; **TENTAR NOVAMENTE** (na
  Conta do Boteco, logo abaixo) volta ao Balcão de Maletas.

## Patch 0.9.1: estatísticas da conta (Caderno de Fiado)

### Motor (`engine/accountStats.js`, gravado em `buxaria_lifetime_stats`)

A carreira inteira, somada run após run. Fica fora do reducer: não mexe em regra, seed nem
save. O App passa os eventos novos da mesa para `trackStatsEvents` (logo antes das
conquistas). "Apagar tudo" não apaga a carreira, como a meta.

| Campo | O que soma |
| --- | --- |
| `runsStarted` / `runsWon` / `runsLost` | runs iniciadas no Balcão (continuar não conta de novo), zeradas e perdidas |
| `totalGoldSpent` | $ gastos na loja (talismã, pedra de grife, reembaralhar), no Mercado Negro, em passes e compras pagas do dorme |
| `totalMugginsClosed` / `totalMugginsEarnings` | pontas fechadas em múltiplo de 5 e o $ que isso rendeu |
| `totalTrancasWon` | rodadas vencidas por tranca |
| `totalBuchasPlayed` | buchas que você jogou na mesa |
| `tilesPlayedCount` | `{ '6-6': 42, ... }` das 28 pedras que você jogou |
| `rivalsDefeated` / `rivalsLostTo` / `biggestLossRival` | mesas vencidas contra cada rival, runs que cada um encerrou e o maior algoz |
| `totalCapsEarned` | Tampinhas Douradas ganhas na vida (quem já tinha tampinhas começa com o saldo) |

Métodos: `trackTilePlay(a, b)`, `trackGoldSpent(amount)`, `trackRunEnd(isVictory, rivalId)`,
mais `trackRunStart`, `trackMuggins`, `trackTrancaWon`, `trackRivalDefeated`,
`trackCapsEarned` e `trackStatsEvents(events, state)`, que junta tudo numa gravação só.

### Tela (`AccountStatsModal.jsx`)

Ícone do caderno no alto da tela inicial, ao lado do livro. Caderno de fiado em papel pardo
gasto, espiral de arame, cantoneiras de lata, linhas pautadas com margem vermelha e letra de
máquina. Três páginas:

- **Resumo da Carreira:** runs zeradas / iniciadas e o aproveitamento, runs perdidas, dinheiro
  gasto na vida e tampinhas coletadas.
- **Análise de Dominó:** a peça mais jogada desenhada (ex.: Bucha de Sena [6|6]) com quantas
  vezes entrou na mesa, múltiplos de 5 fechados e o $ que renderam, trancas vencidas e buchas
  batidas.
- **Dossiê de Rivais:** a maior vítima e o maior algoz, com retrato.

VOLTAR AO MENU (no alto) ou Esc fecha.

## Patch 0.9.0: trilha e entrada de cada chefe, Modo Inferno e Conta do Boteco mais cara

### Uma trilha por chefe (`engine/audioSynth.js`, `data/campaign.js` → `BOSS_TRACKS`)

| Chefe | Faixa | Clima |
| --- | --- | --- |
| Seu Arlindo | `bossArlindo` "Samba da Navalha" | samba-rock malandro a 136 BPM: baixo de serra limpo e sincopado, órgão em stabs, cuíca, agogô, surdo, palma e ganzá |
| Beto Cigano | `bossBeto` "Ferro-Velho" | industrial pesado a 104 BPM: serra esmagada em palhetada abafada, power chord grave, caixa no meio-tempo e batidas de ferro |
| Comendador Moreira | `bossFight` | a elétrica do 0.8.2 (152 BPM, Mi frígio) |
| O Dono da Noite | `bossNoite` "Noite Eterna" | ritual de sintetizador a 116 BPM: pad que respira, arpejo de vidro, bumbo de coração e um sino grave; entra junto com a revelação |

- A Região 3 voltou a ter a faixa dela (`submundoNoir`, a sombria de antes do 0.8.2).
- **Polifonia:** dentro da trilha, cada instrumento tem uma prioridade (chimbal cede a vaga
  antes do sino, do arpejo, do bumbo, da harmonia e do baixo). Uma nota menos importante fica
  de fora em vez de cortar o pad ou o baixo.

### Entrada de cada chefe (`BossIntro.jsx`)

Ao sentar na mesa do chefe, antes da primeira jogada (o rival espera):

- **Seu Arlindo:** a navalha risca a tela na diagonal, as metades se abrem e o nome acende em
  neon (som da lâmina e do neon).
- **Beto Cigano:** uma chapa de ferro enferrujada despenca, bate no chão, a tela treme e saltam
  faíscas e poeira (baque e bigorna).
- **Comendador Moreira:** a cortina de veludo abre, o holofote dourado acende, chovem moedas e o
  nome brilha em ouro (fanfarra de metais).
- O Dono da Noite segue com a entrada dele (0.8.2). Tocar na tela pula; com "menos movimento",
  só o cartão aparece, parado.

### Modo Inferno: Peças Prateadas (`data/difficulty.js`, `data/rivals.js` → `INFERNO_LOADOUTS`)

- **Como liberar:** derrotar o Comendador nas Peças Pretas. Aparece "VOCÊ DESBLOQUEOU: PEÇAS
  PRATEADAS (MODO INFERNO)" e grava `buxaria_silver_tiles_unlocked = true`. No Balcão, é a 3ª
  opção embaixo da maleta (com cadeado até lá).
- **Pedras prateadas:** as suas pedras comuns viram prata escovada com pips vermelho-sangue.
- **Rivais:** todos sentam com talismãs e pedras de grife desde a 1ª mesa (Região 1: 1 talismã e
  2 pedras de grife, a Neide 2 talismãs; Região 2: 2 e 3; Região 3: 3 e 4) e jogam no nível
  agressivo, sem gastar coração à toa para comprar.
- **Chefes:** 5 talismãs e 10 pedras de grife cada (Beto com a taxa de $3 por compra; o
  Comendador imune à 1ª tranca, com os 2 Necróticos).
- **Você:** começa com 6 corações e $5, mas **cada mesa vencida devolve só 1 coração**, a do
  chefe também (no normal são 2, e o chefe cura tudo).

#### O teste das 500 runs (`npm run sim -- inferno 500`, `scripts/simulate-runs.mjs`)

O robô do jogo (a mesma IA dos rivais) senta na sua cadeira e joga a campanha inteira:
escolhe caminhos, compra talismãs e pedras de grife na loja e, antes de cada jogada,
imagina 8 mãos possíveis do rival e joga a rodada até o fim para escolher a melhor. Ele
lembra os números que o rival mostrou não ter e nunca paga coração para comprar. Joga como
veterano: as 4 melhorias da Conta do Boteco e todos os talismãs de conquista. Ele não usa o
Canivete, o Relógio nem o Mercado Negro, então um jogador atento vence mais.

| Modo | Vitórias em 500 runs | Mesas vencidas por run | Arlindo / Beto / Comendador derrubados |
| --- | --- | --- | --- |
| Peças Brancas (normal) | 11 (2,2%) | 2,58 | 135 / 43 / 11 |
| Peças Pretas (difícil) | 3 (0,6%) | 1,49 | 56 / 8 / 3 |
| Peças Prateadas (inferno) | 1 (0,2%) | 1,58 | 45 / 12 / 1 |

Uma mesa só, contra o chefe, com os seus corações cheios (200 mesas cada):

| Chefe | Normal | Inferno |
| --- | --- | --- |
| Seu Arlindo | 54% | 28% |
| Beto Cigano | 24% | 14% |
| Comendador Moreira | 9% | 4% |
| O Dono da Noite | 0% | 1% |

Mais 1500 runs para confirmar (sementes 1001 a 2500): Peças Prateadas 3 vitórias (0,2%),
Peças Pretas 4 (0,27%). Somando as 2000: o Inferno vence 4 vezes, o difícil 7.

`npm run sim -- duelo inferno arlindo 200` mede uma mesa só (você com os corações cheios e sem
talismãs).

### Conta do Boteco mais cara

| Melhoria | Antes | Agora |
| --- | --- | --- |
| Copo Americano | 5 | 10 |
| Amizade com o Valtinho | 8 | 14 |
| Fiado de Rua | 12 | 18 |
| Bolso Fundo | 15 | 22 |

## Patch 0.8.2: maletas fechadas, trilha elétrica dos chefes e a entrada do Dono

- **Maletas fechadas (`CaseCounter.jsx`):** no Balcão todas começam fechadas. Tocar numa
  liberada estala os fechos, a tampa sobe com o brilho de dentro e umas faíscas, e só então
  aparecem o que ela muda, as Peças Brancas/Pretas e o INICIAR. Abrir outra fecha a anterior
  (baque da tampa). Enquanto nenhuma está aberta, as liberadas dão uma balançadinha chamando o
  toque. Maleta recém-liberada: as correntes caem e ela fica fechada, com um pulinho.
- **Trilha dos chefes (`bossFight`, `engine/audioSynth.js`):** nova, elétrica e agressiva:
  152 BPM em Mi frígio, baixo de serra saturado (WaveShaper) em galope com filtro varrendo,
  power chords distorcidos em contratempo, arpejo de onda quadrada, bumbo duplo, caixa no 2 e
  no 4 e chimbal em semicolcheias. O passa-baixa da saída abre enquanto ela toca.
- **Polifonia:** a conta das 6 vozes agora é feita no trecho em que a nota nova vai soar, e a
  voz cortada sai no instante em que a nova entra. Antes, as notas agendadas à frente cortavam
  na hora as que estavam tocando e abriam buracos de silêncio nas faixas (o baixo e o piano do
  jazz e do funk também soam inteiros agora).
- **Entrada do Dono da Noite (`SecretBoss.jsx`, `art/RuneArt.jsx`):** em fases. A luz da mesa
  falha com o zumbido da fiação (3 apagadas e a queimada, abaixo de 3 piscadas por segundo),
  breu com o coração batendo, trovão com o estrobo vermelho enquanto um círculo de runas se
  desenha e cada runa acende com um "tim" frio, dois olhos dourados abrem no meio do círculo e
  piscam, e só então o cartão do Dono, com o círculo girando apagado atrás e runas subindo como
  brasa. A trilha cala durante a entrada e volta com ele. Tocar na tela pula a entrada; com
  "menos movimento", vai direto para a revelação.

## Patch 0.8.1: ajustes de texto

- O botão do Balcão de Maletas virou só INICIAR.
- **Rodapé do mapa:** o rival mostra só o jeito de jogar dele. Saíram o nível de IA, os
  talismãs, as regras da mesa e as pedras de grife (`engine/rivalInfo.js` ficou só com essa
  linha).
- **Tela inicial:** "Criador: Gabriel Modenezzi" saiu de baixo do logo e foi para o canto de
  baixo, apagadinho, ao lado da versão. Tocar ainda abre os créditos.

## Patch 0.8.0: Balcão de Maletas, Conta do Boteco, desafios e o Dono da Noite

### Balcão de Maletas (`CaseCounter.jsx`, `data/maletas.js`, `art/CaseArt.jsx`)

O NOVO JOGO (e o TENTAR DE NOVO do fim de run) abre uma bancada de madeira vista de cima,
sob a lâmpada, com 5 maletas de partida em pixel art 48x48.

| Maleta | Vantagem | Desvantagem | Como liberar |
| --- | --- | --- | --- |
| Clássica | Baralho de osso padrão e $5 | — | Liberada desde o começo |
| Bicheiro | $15 no bolso e a Moeda Furada na hotbar | Cada rival senta com 1 pedra de grife a mais | Ganhar $60 (somando tudo) numa run |
| Borracharia | [5\|5] e [3\|6] de Chumbo no baralho | — | Vencer 3 rodadas por tranca (somando as runs) |
| Trapaceiro | 5 espaços de talismã | Loja do Valtinho 20% mais cara | Comprar 4 talismãs diferentes numa run |
| Seca | Prêmio das mesas em dobro ($16 de base) | Só 1 compra do dorme por turno | Vencer um chefe sem comprar do dorme |

- **Trancada:** a maleta fica fechada, com corrente e cadeado. Tocar mostra a meta (e o
  progresso, quando ela soma).
- **Liberada:** a maleta abre no veludo. Na primeira vez as correntes caem.
- **Escolha das peças:** tocar numa maleta liberada abre embaixo PEÇAS BRANCAS (normal) e
  PEÇAS PRETAS (difícil, com cadeado até zerar a campanha), e o INICIAR.
- **Peças Pretas:** derrotar o Comendador nas Peças Brancas mostra "VOCÊ DESBLOQUEOU: PEÇAS
  PRETAS (MODO DIFÍCIL)" e grava `buxaria_black_tiles_unlocked = true`. Quem tinha a Maleta
  Preta do 0.6.3 já vem com elas liberadas.

### A Conta do Boteco (`RunEndBoard.jsx`, `engine/meta.js`)

- **Tampinhas Douradas** (`buxaria_gold_caps`): desde o 0.9.6, **1 por run, e só vencendo**
  (zerar a campanha, ou vencer O Dono da Noite). Mesa comum, chefe de região e desafio não dão
  mais. A tampinha vai para o aparelho na hora da vitória.
- **No fim de toda run**, perdida ou vencida, abre a lousa: o resumo, as tampinhas da run, o
  saldo e as 4 melhorias permanentes.

| Melhoria | Custo | Efeito |
| --- | --- | --- |
| Copo Americano | 1 | +$2 no começo de toda run |
| Amizade com o Valtinho | 1 | 1º reembaralhar de cada loja de graça |
| Fiado de Rua | 1 | 1º passe voluntário da run de graça (o botão mostra FIADO) |
| Bolso Fundo | 2 | +1 espaço de talismã (o 5º) |

TENTAR DE NOVO leva direto ao Balcão, com as melhorias valendo.

### Desafios (`ChallengesModal.jsx`, JOGAR → DESAFIOS)

| Desafio | Regra | Como liberar | Moldura |
| --- | --- | --- | --- |
| Só no Osso | Lojas e Mercados Negros fechados; só a Clássica, sem talismã nem pedra de grife | Zerar com a Clássica | Osso |
| Mesa Bêbada | A cada 3 turnos as duas pontas mudam de número ao acaso (a ponta trocada balança) | Zerar com o Bicheiro | Bêbada |
| Tudo ou Nada | Você e os rivais com 1 coração em toda mesa | Zerar nas Peças Pretas | Sangue |

- **Como jogar:** JOGAR abre o Balcão com o desafio valendo, e você escolhe a maleta e as
  peças.
- **Recompensa:** concluir dá a moldura (e a tampinha da run vencida). Equipada, a moldura enfeita a borda da
  sua mão na mesa.

### O Dono da Noite (nó 19 secreto: `SecretBoss.jsx`, `art/SecretBossArt.jsx`)

- **Gatilho:** vencer o Comendador com 3 ou mais Necróticos na hotbar. O final não vem.
- **Revelação:** as luzes apagam, rola um trovão sintetizado (`sound.playThunder()`) e a luz
  volta vermelho-sangue piscando, abaixo de 3 vezes por segundo. Com "menos movimento", o
  vermelho fica parado.
- **O rival:** retrato 48x48 com olhos dourados e anéis de caveira; 9 corações (10 nas Peças
  Pretas); mesa de veludo negro com runas a giz rubro.
- **Noite Eterna:** imune a batida comum e a dano direto. Só batida de bucha ou vitória por
  tranca tiram coração dele.
- **Final:** vencer encerra a run com o final da noite (+3 do chefe e +5 da campanha).
- **Zerar conta no Comendador:** as Peças Pretas, os desafios e o Rei da Sinuca já valem ali,
  mesmo que a noite continue.

### Limpeza e desempenho

- **Arquivos removidos:** os retratos 16x16 antigos que o jogo não desenhava mais
  (`components/sprites.js`, `data/portraits.js` e os campos `faces`/`palette` dos rivais), a
  tela das duas maletas soltas (`CaseSelect.jsx`, `HardUnlockModal.jsx`) e a chave antiga da
  Maleta Preta em `progress.js`.
- **CSS:** saíram 56 regras de telas que não existem mais (mapa linear, loja antiga, título
  antigo) e 5 animações órfãs (o CSS caiu ~500 linhas).
- **Exports:** saíram os que nada usava.
- **Hooks:** ficaram fora dos arquivos de componente (react-refresh).
- **Efeito dos eventos:** o App não refaz o efeito a cada mudança de estado; ele lê o estado
  mais recente por ref.
- **Armazenamento:** `engine/storage.js` junta o acesso ao localStorage de conquistas e meta.
- **O que não mudou:** animações, luz da lâmpada, fumaça e fades.

## Patch 0.7.0: conquistas, 20 talismãs novos e o dorme no canto da mesa

### Conquistas (`engine/achievements.js`)

Dez metas. Cada uma libera um talismã para o sorteio da Loja do Valtinho e do Mercado Negro.
Até a meta sair, esse talismã não aparece em lugar nenhum.

| Conquista | Meta | Libera |
| --- | --- | --- |
| Freguês do Zé | Derrote o Tio Zé 2 vezes (somando as runs) | Moeda Furada |
| Boca de Balcão | Compre ao menos 1 item na Loja em 3 nós diferentes na mesma run | Tampa de Garrafa Amassada |
| No Limite do Sangue | Compre a 3ª pedra do dorme (pagando coração) e jogue ela antes da vez do rival | Fósforo Riscado |
| Malandragem de Truco | Feche 3 múltiplos de 5 numa única partida | Baralho de Truco Marcado |
| Cirurgia de Tranca | Vença uma tranca com só 1 pedra na mão | Abridor de Lata Cego |
| Colecionador de Esquina | Equipe 6 talismãs comuns básicos diferentes ao longo das runs | Nota de 3 Reais |
| Milagre de Boteco | Bata a rodada com uma bucha tendo só 1 coração | Fita Crepe do Gambiarra |
| Rei da Sinuca Branca | Vença a campanha na Maleta Branca 2 vezes | Balança de Açougue Descalibrada |
| Mesa Limpa | Derrote o Seu Arlindo ou o Beto Cigano sem tomar dano na partida | Cálice de Sangue de Galo |
| Mão Fechada | Vença uma partida inteira sem comprar do dorme | Dado de Osso Humano |

- O App passa os eventos novos do reducer para `trackAchievements(events, state)`.
  `checkAchievement(id, context)` confere cada meta na hora em que ela pode acontecer.
- Ao sair uma conquista, o jogo grava `achievement_<id>` e `relic_unlocked_<relicId>` no
  localStorage, dispara `buxaria-achievement` na `window` e o talismã já entra no sorteio
  (`UNLOCK_RELICS`).
- Os contadores também ficam no aparelho: vitórias sobre o Tio Zé, campanhas na Branca,
  comuns equipados e lojas da run. "Apagar tudo" não mexe nas conquistas.
- Para a Mesa Limpa, pagar a 3ª compra com coração não conta como dano. Para a Mão Fechada,
  compra forçada (como a da Falsa Partida do Comendador) não conta como compra.
- Quem já tinha zerado a Branca antes do 0.7.0 começa com 1 campanha contada.
- O painel DEV tem LIBERAR A PRÓXIMA e ZERAR CONQUISTAS.

### Aviso de conquista (`AchievementToast.jsx`)

- Um cartão desce no alto da tela, em qualquer tela (menu, mapa, lojas, no meio da
  partida), por cima até do corte de cena.
- O cartão tem moldura dourada, um troféu 40x40 piscando com brilho e
  "CONQUISTA DESBLOQUEADA!", mais o nome da conquista e "Talismã liberado: …".
- Ele chega com uma fanfarra metálica (`sound.playAchievement()`), fica 3,8 s e sobe de
  volta. Vários avisos entram em fila.

### Os 20 talismãs novos (`data/relics.js`, arte em `art/RelicArt070.jsx`)

| Talismã | Raridade | Efeito |
| --- | --- | --- |
| Palito de Dente Usado | Comum | 1ª pedra de soma ímpar da rodada: +$2 |
| Moeda Furada 🔒 | Comum | Passe estratégico custa $1 |
| Pano de Chão Úmido | Comum | Bucha numa ponta: o rival não usa essa ponta na vez dele |
| Tampa de Garrafa Amassada 🔒 | Comum | Rodada sem bucha na mão: +$4 |
| Rádio de Pilha Chiando | Comum | Pontas com soma par: 15% de o rival comprar por engano |
| Fósforo Riscado 🔒 | Comum | 1ª compra da rodada mostra a próxima pedra do dorme |
| Óculos Fundo de Garrafa | Raro | Na vez do rival, a pedra que ele vai jogar aparece virada antes de sair |
| Canivete Suíço Enferrujado | Raro | 1x por partida: 1 pedra da mão vira a bucha do número maior (botão CANIVETE) |
| Baralho de Truco Marcado 🔒 | Raro | Múltiplo de 5 com uma ponta 4: −1♥ no rival |
| Abridor de Lata Cego 🔒 | Raro | Batida com o rival ainda com 2+ pedras: +1 de dano |
| Cinzeiro Cheio de Bitucas (1.4: Lanterna do Vigia) | Raro | Rival passou 2 vezes seguidas: 1 pedra dele fica à mostra |
| Nota de 3 Reais 🔒 | Raro | 1º reembaralhar de cada visita à Loja é grátis |
| Fita Crepe do Gambiarra 🔒 | Lendário | 1x por partida: joga de novo se a próxima pedra encaixa na ponta que abriu |
| Espelho de Banheiro Trincado (1.4: Papel Carbono Amassado) | Lendário | Pedra de grife do rival: a sua comum mais pesada copia o material |
| Balança de Açougue Descalibrada 🔒 | Lendário | Na tranca, sua soma tem −10 |
| Relógio de Parede do Bar | Lendário | Mesa com 4, 8, 12… pedras: ponta direita aceita qualquer número na sua vez |
| Cálice de Sangue de Galo 🔒 | Necrótico | Batida de bucha dá 5 de dano; cada compra custa 1♥ (nunca o último) |
| Dedo de Cadáver Amarrado | Necrótico | Rival compra até achar pedra que encaixa; seus talismãs vendem por $0 |
| Testamento Rasgado | Necrótico | Golpe fatal recomeça a rodada do zero; depois queima ele e mais 1 talismã seu |
| Dado de Osso Humano 🔒 | Necrótico | Toda pedra sua encaixa em ponta 6; passar a vez custa 1♥ (nunca o último) |

🔒 = sai só depois da conquista.

### Livro de Boteco (`CollectionBook.jsx`)

- Os talismãs de conquista ainda trancados aparecem como silhueta escura com um "?" de
  pixel e o nome BLOQUEADO.
- No lugar do efeito, uma caixa pontilhada âmbar diz "[?] COMO DESBLOQUEAR: …". Nas metas
  que somam, ela mostra o progresso (Tio Zé 1/2, comuns 3/6, campanhas 1/2).
- Liberados, eles aparecem inteiros: sprite 40x40, nome, raridade, efeito e o selo
  DESBLOQUEADO com o nome da conquista.
- O topo da aba mostra CONQUISTAS N/10.

### Dorme no canto da mesa (`TableBoard.jsx`)

- A pilha de pedras viradas e quantas ainda restam saíram do cabeçalho do rival. Agora ficam
  grandes, no canto de cima à direita do feltro.
- Com 3 ou menos o número fica âmbar; vazio, vermelho com VAZIO. Cada compra dá um pulinho
  no número.

## Patch 0.6.3: maletas de dominó (Modo Normal e Modo Difícil)

### Mesa das maletas (`CaseSelect.jsx`, `art/CaseArt.jsx`, `TitleScreen.jsx`)

O NOVO JOGO abre uma mesa de feltro escuro sob a lâmpada, com duas maletas em pixel art 48x48:

- **Maleta Branca** (modo clássico): estojo de madeira marfim com fechos dourados e pedras de
  osso. Sempre liberada; começa a run no modo normal.
- **Maleta Preta** (modo difícil): couro preto, cantoneiras de metal escovado e pedras de ônix
  com pips brancos.
  - Trancada: fica presa por corrente e cadeado. Tocar avisa
    "TRANCADO! DERROTE O COMENDADOR MOREIRA NO MODO NORMAL PARA DESBLOQUEAR.".
  - Liberada: na primeira vez o cadeado abre e as correntes caem; depois ela fica aberta, com
    uma aura roxa.
- O NOVO JOGO no fim de uma run volta para esta mesa.

### Desbloqueio (`HardUnlockModal.jsx`, `engine/progress.js`)

- Zerar a campanha normal com a Maleta Preta ainda trancada abre, antes do final, uma lousa:
  "CAMPANHA NORMAL CONCLUÍDA! VOCÊ QUEBROU A BANCA DO COMENDADOR!".
- A Maleta Preta destranca na tela, com o som seco da corrente, e aparece
  "NOVO MODO DESBLOQUEADO: DOMINÓ PRETO (MODO DIFÍCIL)".
- A chave `buxaria_hard_mode_unlocked = true` vai para o localStorage na hora.
  "Apagar tudo" nas Opções não tira o desbloqueio.
- O painel DEV tem LIBERAR / TRANCAR A MALETA PRETA, para testar.

### Dominó Preto (`DominoTile.jsx`, `tileSkin.js`)

Na Maleta Preta as pedras comuns da partida (sua mão, a mesa e as do rival) ficam em ébano
fosco (`#1c1917`), com a divisória grafite e os pips brancos. As pedras de grife não mudam:
Ouro, Rubi, Cristal, Chumbo e Fantasma continuam com o material delas.

### Calibragem do Modo Difícil (`data/difficulty.js`, `data/rivals.js` → `HARD_LOADOUTS`)

| | Normal | Difícil |
| --- | --- | --- |
| Você | 5♥, $5 | 4♥ (teto 4), $3 |
| Região 1 | só pedras comuns, IA intuitiva | 1 pedra de grife + 1 talismã, IA calculista |
| Região 2 | 1–2 grifes, até 2 talismãs | 2 grifes, até 2 talismãs, contas precisas de tranca e de 5 |
| Região 3 | até 3 grifes, 2 talismãs | 3 grifes (Rubi, Fantasma) + 2 talismãs perigosos, IA mais agressiva |
| Seu Arlindo | 5♥ | 6♥, 4 buchas de Chumbo |
| Beto Cigano | 6♥, taxa de $2 | 7♥, taxa de $3, 2 Ouros e 1 Rubi |
| Comendador | 7♥, Dedal + Carteira | 8♥, Tranca Cadavérica + Falsa Partida, imune à 1ª tranca |

Prêmio das mesas, loja, Mercado Negro e regras do dominó são iguais nos dois modos.
O save guarda a maleta da run.

### Correção: balão de fala do rival (`RivalSpeech.jsx`)

Desde o 0.5.5 o balão do rival não sumia: ficava na mesa até a próxima fala e podia cobrir
uma ponta. A regra de saída estava numa camada de CSS que perdia para a de entrada. Agora:

- ele some sozinho uns 2 segundos depois de terminar a frase;
- ele some na hora quando você escolhe uma pedra, para as pontas ficarem à vista.

## Patch 0.6.2: 15 rivais por run, mapa limpo e "Nas duas pontas!"

- **Elenco sorteado** (`engine/campaignMap.js` → `runCast`):
  - cada run escala 15 dos 18: em cada região o chefe é fixo e 4 dos outros 5 são sorteados;
  - quem fica de fora muda de run para run;
  - entre os 4, o de menos corações abre a região.
- **Nada repetido por região:** cada rival, a Loja do Valtinho, o Mercado Negro e o Seu Tião
  aparecem uma vez só. Os andares 2 a 5 têm 6 nós (3 mesas + os 3 desvios) em 1 a 3 faixas.
  Todo caminho tem de 1 a 3 mesas no meio, e sempre há uma bifurcação entre mesa e desvio.
  O save foi para a versão 3: saves da 0.6.1 não continuam.
- **Mapa:** nós que você ainda não alcança ficam levemente apagados; os caminhos abertos pulsam.
  O rival de cada mesa só aparece quando o caminho até ela abre (ou depois de vencido); até lá a
  polaroid mostra "?", também na região em que você está (o chefe aparece só em silhueta).
- **Painel DEV:** a seção ENTRAR DIRETO abre a loja, o Mercado Negro ou o Seu Tião da região
  atual, até no meio de uma mesa.
- **Mesa:** o som e o menu saíram de cima da mão do rival. Agora ficam na fileira dos seus
  talismãs, à direita.
- **Nova batida "Nas duas pontas!"** (`classifyBatida` → `duasPontas`):
  - bater com uma pedra que servia nos dois lados, sem ser Cruzada
    (ex.: 4|2 com as pontas 4 e 4), arranca 2 corações;
  - um balão rápido estoura no alto do feltro, creme quando é sua e vermelho quando é do rival;
  - a Cruzada (3|5 em pontas 3 e 5) continua valendo 3.

## Patch 0.6.1: campanha em teia, Mercado Negro e Seu Tião

A campanha deixou de ser uma trilha fixa de "luta → loja → próximo". Cada run sorteia, pela
semente, uma **teia de caminhos** no estilo Slay the Spire / FTL, e os 18 rivais estão nela.

### Teia procedural (`engine/campaignMap.js`, `data/campaign.js`, `CampaignMap.jsx`)

- 3 regiões × 6 andares, de baixo para cima:
  - **andar 1**: um rival de entrada (Tio Zé, Marcão do Guincho, Carlinhos Mão Leve);
  - **andares 2 a 5**: 2 ou 3 caminhos (esquerda, centro, direita) que se cruzam só entre vizinhos.
    Eles misturam **COMBATE** (um dos 4 rivais comuns da região), **LOJA DO VALTINHO**,
    **MERCADO NEGRO** e o **SEU TIÃO DAS MOEDAS**;
  - **andar 6**: todos os caminhos convergem no chefe (Seu Arlindo, Beto Cigano, Comendador Moreira).
- Escalação por região:
  - R1: Tio Zé · Tonho do Gás, Baiano da Sinuca, Valdir Borracheiro, Dona Neide · Seu Arlindo;
  - R2: Marcão do Guincho · Serginho 22, Cida da Marmita, Paulinho Pente Fino, Tião Navalha · Beto Cigano;
  - R3: Carlinhos Mão Leve · Bigode de Ouro, Madama Sofia, Doutor Fausto, Alemão do Ferro Velho · Comendador Moreira.
- Garantias de cada sorteio (se uma falha, sorteia de novo com a mesma semente):
  - os 4 comuns de cada região estão em algum nó, então os 18 estão no mapa. Quem fica fora do
    caminho que você escolhe não é enfrentado nesta run;
  - todo caminho tem 2 ou 3 mesas nos andares do meio e nunca o mesmo rival duas vezes;
  - toda região tem loja, mercado e Seu Tião, e nenhum caminho passa por dois especiais iguais seguidos;
  - pelo menos duas bifurcações põem lado a lado uma mesa e um desvio sem luta.
- A loja virou um caminho opcional: vencer a mesa volta direto ao mapa.
- O mapa mostra a teia inteira:
  - os caminhos abertos pulsam e o que você percorreu fica riscado a giz;
  - o que ficou para trás apaga;
  - regiões futuras mostram só o tipo do nó (e a silhueta do chefe).
- O save (v2) guarda só a semente, o nó atual e o caminho; a teia é refeita dela.

### Mercado Negro (`BlackMarketModal.jsx`, `engine/blackMarket.js`)

O beco do **Corvo da Madrugada** (encapuzado, olhos vermelhos, 48x48) vende 3 dos 5 talismãs da
nova raridade **NECRÓTICA** ($18 a $26). Eles nunca aparecem na loja do Valtinho:

| Talismã | Efeito |
| --- | --- |
| Pacto do Coveiro | +2 de dano em toda batida sua; a 3ª compra do turno custa 2 corações |
| Osso Ensanguentado | cada bucha sua que entra na mesa arranca $3 do rival |
| Olho da Morte | rival em 1♥: qualquer pedra com 0 ou 6 que você jogar acaba a partida |
| Tranca Cadavérica | rodada em tranca custa 3♥ a quem perder a soma (vale para os dois) |
| Falsa Partida | 1x por partida, o golpe fatal deixa você com 1♥ e o rival compra 2 |

### Seu Tião das Moedas (`CoinEventModal.jsx`)

O velho no engradado de cerveja dá uma gorjeta de **$1 a $12**, fixa pela semente:

- cada dólar é uma moeda voando para o contador;
- cada moeda toca um "tim" metálico um semitom acima do anterior;
- a contagem fecha com o tilintar do caixa.

### IA por região (`data/rivals.js` → `AI_TIERS`, `ai/tioZeAI.js`)

- **R1, intuitiva**: baralho 100% osso. Cada um joga no instinto do próprio estilo.
- **R2, calculista**: 1 ou 2 pedras de grife e até 2 talismãs passivos. Conta uma jogada à frente
  para fechar múltiplo de 5.
- **R3 e chefes, agressiva**: até 3 pedras de grife (com Rubi e Fantasma) e 2 talismãs fortes.
  Arma a batida e solta Rubi, Chumbo e Fantasma quando você está sem a ponta. Ninguém espia a sua mão.

### Corte de cena (`ScreenTransition.jsx`)

Uma camada preta global (`.screen-transition-overlay`, sem toque) faz o corte em:

- escolher nó no mapa;
- voltar ao mapa depois da vitória;
- entrar e sair da loja, do beco e do Seu Tião;
- novo jogo, continuar e menu.

Ela escurece em 350 ms, a cena troca por baixo e ela clareia em mais 350 ms.

## Patch 0.5.5: menu limpo, balões inteiros, botões de placa e a Loja como cena

### Tela inicial (`TitleScreen.jsx`, `BuxariaLogo.jsx`)
- **Logo BUXARIA em SVG vetorial:** letras lapidadas (cantos em 45°) numa grade 7×10, extrusão 3D
  cor de sangue seco, contorno preto, face de osso, chanfro duplo (filete de osso + faixa de metal),
  rachaduras e o feixe especular cruzando a cada ~6 s. Embaixo: **"Criador: Gabriel Modenezzi"**
  (tocar abre os créditos). 3 toques no logo continuam liberando o painel DEV.
- **Ícones nos cantos** (pixel art 40×40, `art/SceneArt.jsx`): livro de couro com a pedra [2|1]
  na capa → COLEÇÕES; engrenagem de latão → OPÇÕES. Saíram os botões de texto do centro.
- **JOGAR é só a palavra:** marfim/âmbar, sombra funda; ao tocar cresce 5% e acende em dourado.
  No mesmo lugar surgem **CONTINUAR** (dourado com run salva, apagado sem), **NOVO JOGO** e
  **VOLTAR**, também só em texto. Com run salva, o NOVO JOGO confirma ali mesmo.

### Balão de fala (`RivalSpeech.jsx`)
- A frase nunca mais é cortada: o balão se ajusta e quebra linha. O tamanho final é reservado
  desde o início, então ele não pula enquanto o texto é digitado com a voz do rival.
- Veludo escuro (zinc-900/95), borda de 1,5 px cor de osso/âmbar, vinheta por dentro e cauda em
  degraus de pixel apontando para o retrato. Na mesa ele aparece logo abaixo do cabeçalho.

### Botões e hotbar
- **Todos os `.btn-pixel` viraram placas de metal entalhadas:** chanfro claro de 2 px em cima,
  base escura de 4 px, letra em baixo-relevo e rebites; ao tocar afundam 2 px na hora com o
  **clique mecânico** (`sound.playClick`, tocado pelo App em qualquer placa). Tons:
  **JOGAR/ABRIR/SENTAR/PRÓXIMA RODADA** verde-oliva aceso, **PASSAR** ferrugem/vinho,
  **ENTRAR NA LOJA** dourado fosco pulsando, o resto em ferro escovado ou latão.
- **Talismãs soltos na mesa** (`Hotbar` com `bare`): sem moldura nem vagas vazias, cada um flutua
  com a própria sombra no feltro (seus e os do rival). O toque longo continua abrindo o balão.

### Loja Clandestina (`Shop.jsx`)
- Cena de balcão: **toldo listrado** vinho/bege com barra denteada, **lâmpada** pendurada com o cone
  de luz, prateleira de garrafas e o **Valtinho do Bar** (48×48: bigodão, palito no canto da boca,
  regata e avental manchado), respirando e piscando, com balão e voz própria. Ele recebe
  ("Só mercadoria quente...", "Vai levar ou vai ficar só olhando?", "O Tio Zé mandou te cobrar o
  dobro...") e reage a compra, venda, reembaralhar, falta de dinheiro e bolsa cheia.
- **Balcão de madeira** com marcas de copo: os 3 talismãs no **veludo vermelho** (sprite 48 e sombra)
  com **etiqueta de papel pardo** (raridade, nome, preço na moeda dourada); as 2 **pedras de grife**
  inclinadas no **expositor** escuro, com o material animado e **fita crepe** ("Substitui [X|Y] comum"
  e o preço). Tocar compra; segurar mostra o efeito.
- **Bolsa de Talismãs:** 4 nichos entalhados na frente do balcão; tocar abre o recibo de venda a 50%.
- **REEMBARALHAR** é um copo de dados de couro virado (balança, faz o barulho de dados chacoalhando
  e mostra o preço: $3, $5, $8, $12). **VOLTAR AO MAPA** é uma placa de madeira com pregos, que mostra
  o próximo rival.

## Patch 0.5.4: passe com custo, áudio novo e iPhone sem lag

### Regra do PASSAR A VEZ (`engine/dominoLogic.js` → `getPassAvailability`, `engine/powers.js`, `engine/gameReducer.js`)
- O passe deixou de ser de graça a qualquer hora. A regra fica no motor, então vale para o botão, para o
  painel DEV e para as simulações:
  - sem jogada e com dorme: **comprar antes** (a 1ª é grátis); o botão fica apagado;
  - com jogada e sem compra no turno: **$3** pelo passe estratégico; sem saldo, **SALDO INSUFICIENTE ($3)**;
  - depois de comprar ao menos 1: passa de graça.
- **Passe automático:** comprou, nada encaixa e não dá para comprar de novo → o reducer trava a mesa
  (`pending: forcedPass`, evento `noMoves`), a faixa vermelha **SEM JOGADAS DISPONÍVEIS! TURNO PASSADO!**
  aparece no centro do feltro (`components/NoMovesBanner.jsx`), o sintetizador toca o "uó-uó-uóóó"
  descendente e, 1,6 s depois, a vez vai sozinha para o rival. Se o Relógio Quebrado estiver pronto, o
  passe não é automático (desfazer ainda é uma saída).
- Testes em `engine/__tests__/passRule.test.js`.

### Direção de áudio (`engine/audioSynth.js`)
- **Saída quente:** tudo passa por um passa-baixa em **2800 Hz** com leve ressonância (vinil).
- **Ducking:** pedra batendo, dano de coração e cada sílaba do rival abaixam a música **30%** por 200 ms
  (rampa exponencial) e ela volta suave.
- **Trilha adaptativa a 128 BPM** (sequenciador com antecedência, sem atraso de timer):
  bossa-funk com **contrabaixo acústico** (decay natural, mono como um instrumento de verdade) e
  **piano elétrico** em senoides com tremolo. Boteco em ii-V-I, Clube da Sinuca no funk, Submundo/chefes
  em menor. **Camada de tensão:** com 1 ou 2 corações de alguém, entram hi-hats em semicolcheias, o filtro
  abre para **4500 Hz** e o andamento acelera 8%.
- **Vitória da partida:** a trilha sai, **fanfarra maior** limpa (metais + prato) e só então entra a
  trilha suave da **Loja Clandestina** (`lojaLounge`, 96 BPM). Rodada vencida: "tã-dã" maior curto.
- **Pedra na mesa:** clique de osso/marfim (800 Hz, 15 ms) + baque oco da madeira (120 Hz, 80 ms), pitch ±5%.
  **Grife:** ouro tilinta cristalino, rubi solta um sub-grave quente, cristal toca um sino com eco.
- **iOS:** no máximo **6 vozes** soando (cada oscilador ou ruído conta; música cede antes dos efeitos,
  com fade de 15 ms) e toda nota termina com `stop()` + `disconnect()` de todos os nós.
- Testes em `engine/__tests__/audioEngine.test.js` (Web Audio simulado).

### Desempenho no Safari do iPhone
- **Luz nas pedras** (`components/tileLighting.js`): antes media todas as pedras e reescrevia variáveis
  CSS ~40 vezes por segundo (layout + repintura da mão e da mesa inteiras). Agora: ~15 atualizações por
  segundo, posições medidas a cada 300 ms e valores em degraus, então a maioria dos quadros não escreve nada.
- **Lâmpada e facho** animam só `transform`/`opacity` (a falha do sprite saiu de `filter` para opacidade,
  o tranco da lâmpada usa `transform`, sem `mix-blend-mode` nas camadas que se mexem).
- **Feltro isolado:** `contain: layout paint` em `.felt-table`.
- **Reflexo e material** (`.shimmer-active`, ouro, rubi, cristal, fantasma) só animam na pedra selecionada e
  nas duas pontas abertas; as em repouso ficam em gradiente estático (`DominoTile` `still`). Flutuação do
  leque, pulso das pontas, brasas do rubi e arco-íris do cristal passaram para `transform`/`opacity`.
- **React.memo** na mesa, no leque (e em cada pedra dele), nos botões, no cabeçalho do rival, na hotbar e
  nas moedas; `useStableHandler`/`useStableValue` (`components/useStable.js`) mantêm as props estáveis.
  Medido no Chromium com a mesa parada: ~65% menos trabalho na thread principal que o 0.5.1.

## Patch 0.5.1: luz viva e pedras deslizando

- **Lâmpada pendurada de verdade** (`components/LampRig.jsx`): balança como pêndulo (±7°, pivô no fio)
  e o facho + a mancha de luz ficam presos nela, varrendo o feltro e clareando as pedras por onde passam.
  Na mesa e no menu.
- **A lâmpada falha:** pisca duplo, zumbe e dá um apagão de ~¼ s; a mesa (ou o salão do menu) escurece junto.
  Cada pedra batida dá um tranco na lâmpada (`components/lampKick.js`).
- **A luz bate nas pedras** (`components/tileLighting.js`): o brilho fica no lado virado para a lâmpada,
  a sombra cai para o lado oposto e as duas andam quando ela balança; longe da mancha de luz a pedra fica
  mais escura, e no apagão as da mesa e as da sua mão escurecem juntas.
- **Pedra deslizando até a ponta** (`components/tileFlight.js`): levanta da mão, desliza em curva girando
  para a orientação da mesa, com rastro e sombra no pano, e cai com SLAM + tremida. A do rival sai da mão
  dele no topo virando de costas para a face e fica 800 ms em destaque.
- **OPÇÕES → ANIMAÇÕES: COMPLETAS/REDUZIDAS.** O "Reduzir Movimento" do iPhone não desliga mais as
  animações sozinho (era o que deixava a mesa parada); quem quiser menos movimento escolhe aqui.

## Patch 0.5.0: arte 40x40 em tudo, física das jogadas e telas novas

- **Arte 40x40 em 100% do jogo** (`components/ArtSprites.jsx`, SVG com `crispEdges`, sem imagens):
  os 18 rivais (4 humores + boca falando cada), os 15 talismãs (volume 3D, sombra no chão, brilho)
  e os ícones de interface (moeda, coração inteiro/quebrado, som, menu, lâmpada, olho).
  `art` em `data/rivals.js` e `data/relics.js` aponta para cada desenho (`components/artRegistry.js`).
- **Cabeçalho do rival travado** (`RivalBench.jsx`): caixa de 96px, bloco fixo de 160px à esquerda
  (retrato, status, nome, corações, moedas, dorme, talismãs), fala em posição absoluta numa linha e
  a mão presa à direita. Cada pedra do rival tem vaga fixa (`RivalHand.jsx`): jogar uma não mexe
  nas outras.
- **Física das jogadas** (`components/tileFlight.js`): a pedra sai da sua mão (ou do topo, do rival),
  desliza 360–400 ms até a ponta girando para a orientação da mesa (bucha chega atravessada) e
  assenta com SLAM de osso na madeira e tremida de 150 ms. A do rival fica 800 ms em destaque.
- **Luz** (`index.css`): `.swinging-lamp` e `.dynamic-light-cone` (balanço e flicker de bar),
  `.shimmer-active` (feixe especular). Pedras de grife: ouro com feixe cruzando, cristal holográfico
  (`holoPrismCycle`), rubi batendo (`rubyHeartbeat`) com pips em brasa, fantasma flutuando
  (`ghostEthereal`), chumbo fosco com rachadura em relevo.
- **Telas:** logo com relevo 3D duplo e botões que afundam 3px; mapa com polaroids, trilha a giz,
  marcas de copo e cinzas; loja em 4 quadrantes sem rolagem; Livro de Boteco encadernado em couro
  com abas de fita; vitória numa lousa de bar com o rival nocauteado e as moedas contando.

## Patch 0.5: arte em alta densidade e cards com relevo

- **Sprites 40x40** em `components/HighDensitySprites.jsx` (SVG com `crispEdges`, sombreamento em
  camadas): o **Tio Zé** (quepe, rugas, barba por fazer, cigarro com brasa), a **Caneca de Chopp**
  trincada, o **Dado Viciado** isométrico e o **Olho de Vidro**. O Tio Zé tem os 4 humores do jogo,
  mexe a boca a cada letra da fala e solta fumaça da brasa (no "ferido" o cigarro cai).
- `art` em `data/rivals.js` e `data/relics.js` liga cada um ao desenho (`components/artRegistry.js`);
  quem ainda não tem desenho novo continua no pixel art antigo (`RelicIcon.jsx`, `RivalAvatar.jsx`).
- **RetroCard** (`components/RetroCard.jsx`): card com borda na cor da raridade e chanfro embaixo,
  que afunda ao apertar. Usado nas cartas da loja e no Livro de Boteco.
- **Mesa:** vinheta mais profunda e moldura chanfrada escura por cima do feltro (mogno no Comendador).

## Patch 0.4.2: iluminação viva

- **Lâmpada balançando** (`.animate-lamp-swing`, 7 s) na mesa e no menu, presa pelo fio no teto.
- **Cone de luz** sobre o feltro (`.animate-light-cone`): balança junto com a lâmpada e pisca de
  leve como luz de bar antigo, com uma falha rápida de energia de vez em quando.
- **Reflexo nas pedras** (`.tile-shimmer-effect`): um feixe de luz passa pelas pedras da sua mão
  (em onda pelo leque) e pelas duas pontas abertas da mesa. A camada é recortada no formato da
  pedra, então os anéis de seleção não são cortados.
- **Fumaça do Tio Zé:** três baforadas defasadas sobem da brasa do cigarro (some quando ele é ferido
  e o cigarro cai). `smoke` em `rivals.js` diz de onde sai.
- Tudo desliga com "Reduzir movimento" do iPhone.

## Patch 0.4: campanha, menus e mesa viva

### Menu principal (`TitleScreen.jsx`)
Lâmpada, logo **BUXARIA** com contorno pesado e quatro botões:
- **JOGAR** → NOVO JOGO ou **CONTINUAR** (apagado se não houver run salva).
- **OPÇÕES** → volume dos efeitos, volume da música/bar, vibração e resetar progresso (pede confirmação).
- **COLEÇÕES** → o **Livro de Boteco** com todos os talismãs, pedras de grife e rivais. O que você já
  viu (loja, hotbar do rival, seu baralho, mesa) mostra ícone, nome e efeito; o resto é silhueta com "?".
- **CRÉDITOS** da mesa.

### Campanha (`src/data/campaign.js`, `CampaignMap.jsx`)
3 regiões × 6 nós = 18 rivais. Os nós 1–5 sobem de dificuldade; o 6º é o **chefe**.
Trilha vertical de baixo para cima: o nó vencido ganha um **X de giz** e libera o próximo.

| Região | Rivais (chefe por último) |
| --- | --- |
| 1. Boteco da Esquina | Tio Zé · Tonho do Gás · Baiano da Sinuca · Valdir Borracheiro · Dona Neide · **Seu Arlindo, o Rei da Bucha** (5♥, bucha dele dá dano dobrado) |
| 2. Clube da Sinuca Clandestino | Marcão do Guincho · Serginho 22 · Cida da Marmita · Paulinho Pente Fino · Tião Navalha · **Beto Cigano, o Banqueiro** (6♥, cobra $2 a cada compra sua) |
| 3. Submundo do Jogo do Bicho | Carlinhos Mão Leve · Bigode de Ouro · Madama Sofia · Doutor Fausto · Alemão do Ferro Velho · **Comendador Moreira, o Dono do Boteco** (7♥, 2 talismãs lendários, imune à 1ª tranca) |

Regras próprias (`mechanics` em `rivals.js`, aplicadas no `gameReducer.js`): Cida recupera 1♥ quando
você passa; Paulinho vê a sua pedra mais pesada e Sofia as suas buchas (a IA usa e a sua mão marca com
um olho); Carlinhos rouba $2 quando casa as duas pontas; as pedras do Alemão valem 2× na tranca.

- **Seus corações continuam** de um nó para o outro: vencer cura **+2♥**, vencer chefe cura tudo.
- **Save** (`engine/save.js` + `engine/progress.js`, localStorage `buxaria:run`): gravado no mapa e na
  loja (nó, vida, moedas, talismãs, pedras de grife e a vitrine como estava). Perder ou vencer a run apaga.
- Vencer o Comendador encerra a run: **VOCÊ É O NOVO DONO DO BOTECO**.

### Loja em grade
Topo com saldo e a sua hotbar (toque para vender); 3 cartas quadradas de talismã em cima; 2 cartas
largas de pedra de grife embaixo, com o material animado e "Substitui [X|Y]". Reembaralhar fica mais
caro na mesma visita: **$3, $5, $8, depois $12**. Chance de raridade por região:

| Região | Comum | Raro | Lendário | Mítico |
| --- | --- | --- | --- | --- |
| 1 | 60% | 35% | 5% | 0% |
| 2 | 45% | 35% | 15% | 5% |
| 3 | 30% | 30% | 25% | 15% |

### Mesa
- Fala do rival num **balão compacto** colado no retrato, some em 2,5 s. Os avisos de +$3 e de talismã
  viraram **textos flutuantes**: o "+$3 Σ10" sobe da pedra jogada até o contador de moedas.
- **Toque só seleciona.** Jogar é no botão JOGAR ou na vaga pontilhada da mesa (sem toque duplo).
- **Jogada do rival:** "PENSANDO..." embaixo do retrato (mín. 600 ms) → a pedra voa da mão dele até a
  ponta (400 ms) → **SLAM** seco de osso na madeira + a mesa treme 100 ms → 800 ms de destaque (anel
  amarelo pulsando, escala 1,05 e o rótulo "[4|3]"). Só então a sua vez libera.
- Feltro com a cor de cada rival, enfeites (giz, rasgo e marca de caneca, neon, cinzas e moedas, névoa
  tóxica, runas, ferrugem, conhaque e mogno) e clima por região (fumaça no clube, brasa no submundo).
- Pedras de grife: Ouro com reflexo contínuo, Rubi pulsando com brasas subindo, Cristal com prisma de
  arco-íris na borda, Chumbo em metal escuro com rachadura em relevo, Fantasma flutuando (75–95%).
  Cada uma tem som próprio ao entrar na mesa (moedas, sino de vidro, baque grave com eco, bigorna).

## Patch 0.3: run roguelike, Loja Clandestina e rivais

> Parte deste patch mudou no 0.4 (vida entre nós, ordem fixa dos rivais, preço do reembaralhar): veja acima.

### A run
- Você começa com o baralho de 28 pedras **100% comum** e sem talismãs, contra o **Tio Zé**.
- Uma **partida** é vencida zerando os corações do rival (3 na maioria; o Tião Navalha tem 5,
  o Beto Cigano 4). Seus 5 corações voltam cheios a cada partida; perder uma partida acaba a run.
- Vencer paga **$8** (o Tião paga +$4, o Beto +$15) e abre a **Loja Clandestina do Boteco**.
- Moedas, talismãs e o seu baralho passam de uma partida para a outra.

### Baralho próprio (`state.decks`)
As pedras de grife compradas **substituem** a comum no seu baralho: ele continua com 28. Quando
a pedra cai na sua mão (distribuição ou compra), ela vem aprimorada; se cair na mão do rival, é a
comum dele. O rival tem o baralho dele (o Tião Navalha começa com um [4|6] de Chumbo).

### Loja Clandestina (`src/components/Shop.jsx`, `src/engine/shop.js`)
- Saldo, sua hotbar em **modo venda** (toque num talismã → "VENDER POR $X?").
- **3 talismãs** e **2 peças de grife** sorteados ("[4|2] de Ouro substitui o seu [4|2] comum").
- **Reembaralhar** por $3. Hotbar cheia: "HOTBAR CHEIA! VENDA UM TALISMÃ ANTES DE COMPRAR OUTRO".
- Mostra o próximo adversário e o botão **PRÓXIMO ADVERSÁRIO**.

### Raridades (`src/data/rarities.js`)

| Raridade | Cor | Preço | Revenda | Talismãs | Peças |
| --- | --- | --- | --- | --- | --- |
| Comum | verde | $4–6 | $2 | Cinzeiro, Borracha, Caneca, Giz | — |
| Raro | azul | $7–10 | $4 | Olho de Vidro, Dado Viciado, Chave de Fenda, Bucha de Aço | Ouro |
| Lendário | roxo | $12–16 | $7 | Dedal, Espelho, Carteira, Anel | Cristal, Chumbo |
| Mítico | dourado/sangue | $18–25 | $10 | Mão Grande, Relógio Quebrado, Barbante Mágico (vê 3, escolhe 1) | Rubi, Fantasma |

### Toque longo (350 ms)
Segure uma pedra aprimorada da mão, um talismã (seu, do rival ou da loja) ou uma peça de grife:
aparece um balão com nome, raridade e efeito. Soltar fecha. Toque rápido continua jogando.

### Mesa espelhada
- **Sua hotbar** logo acima do leque (com DESFAZER do Relógio e o botão DEV, se liberado).
- **Bancada do rival** no próprio feltro (sem madeira): retrato, hotbar 2x2 dele, corações, moedas,
  dorme e a mão dele flutuando virada para baixo, ~27% menor, com as pedras reveladas de frente.

### Rivais (`src/data/rivals.js`)

| Rival | Corações | Começa com | Estilo |
| --- | --- | --- | --- |
| Tio Zé | 3 | — | o clássico (abre a run) |
| Seu Arlindo, o Velho Truqueiro | 3 | Chave de Fenda | solta buchas logo no começo |
| Dona Neide, a Rainha da Tranca | 3 | Dedal de Chumbo | defensiva, iguala pontas e tranca |
| Marcão do Guincho | 3 | Cinzeiro de Bar | pesado e agressivo, força você a comprar |
| Tião Navalha | 5 | um [4|6] de Chumbo no baralho | malandro, caça múltiplo de 5 |
| Beto Cigano (mítico, raro) | 4 | Anel do Bicheiro | joga rápido, blefa nas falas, pote alto |

Os talismãs valem para o **dono**: o Cinzeiro do Marcão paga ele quando VOCÊ compra ou passa,
o Dedal da Neide tira o SEU coração, o Anel do Beto cobra de você. A IA usa pesos por rival
(`style` em `rivals.js`, aplicados em `scoreMove`).

## Patch 0.2: talismãs, peças aprimoradas e painel DEV

### Peças aprimoradas (`src/data/enhancedTiles.js`)

O aprimoramento fica na pedra (`tile.enhancement`) e vai junto para a mesa. Desde o 0.3 elas
vêm da Loja Clandestina e substituem a comum no baralho de quem comprou (ver acima).

| Pedra | Visual | Efeito |
| --- | --- | --- |
| Ouro | metal dourado polido, pips escuros, reflexo correndo | +$4 ao jogar; +$10 se você vencer a rodada com ela na mão ou na mesa |
| Rubi (Sanguinária) | carmesim brilhante, brilho vermelho pulsando | se o Tio Zé tiver que comprar ou passar logo depois, toma 1 de dano direto |
| Cristal (Camaleão) | ciano translúcido, neon | a ponta que ela deixa aceita qualquer número na SUA próxima jogada (para o Tio Zé vale o número normal) |
| Chumbo | ferro fosco escuro, rachado | congela a ponta durante a próxima vez inteira do Tio Zé |
| Fantasma | roxo translúcido, pulsação espectral | jogar não gasta a sua vez |

O "shader" de cada uma é CSS puro (`.tile-enh-<id>` em `index.css`): gradientes, chanfro com
`--d`, pips recoloridos e duas camadas extras (`.tile-enh-layer` por dentro, `.tile-enh-glow` por
fora), animadas só com `opacity`/`translate` para não pesar no iPhone. Vale na mão, na mesa, no
resultado da rodada e no painel DEV. Na mesa, a ponta congelada aparece em ferro e a curinga em ciano.

### Talismãs (`src/data/relics.js`)

Até 4 na sua hotbar (acima do leque). Segure um talismã para ver nome, raridade e efeito.
Desde o 0.3 eles são comprados na Loja Clandestina (raridades e preços na tabela acima).

| Talismã | Efeito |
| --- | --- |
| Caneca de Chopp | jogar bucha não gasta a vez |
| Olho de Vidro | revela as 2 pedras mais altas do rival |
| Borracha Escolar | 1x por rodada, encaixe com 1 número de diferença |
| Cinzeiro de Bar | +$2 cada vez que o rival compra ou passa |
| Dado Viciado | começa a rodada com pelo menos 2 pedras de 6 |
| Barbante Mágico | ao comprar, vê 3 e escolhe 1 (as outras vão pro fundo do dorme) |
| Giz de Sinuca | fechar múltiplo de 5 deixa descartar 1 pedra pro fundo do dorme |
| Chave de Fenda | suas buchas valem 0 na tranca |
| Dedal de Chumbo | o rival comprou/passou 2 vezes seguidas: −1 coração |
| Espelho Retrovisor | mostra a pedra que o rival acabou de comprar |
| Anel do Bicheiro | pontas iguais depois da sua jogada: rival −$3 (ou −1 coração sem dinheiro) |
| Bucha de Aço | a [0\|0] encaixa em qualquer ponta |
| Carteira Recheada | +1 de dano na batida a cada $15 que você tem |
| Mão Grande | batida com o rival de 4+ pedras: dano dobrado |
| Relógio Quebrado | 1x por rodada, botão DESFAZER: a última pedra do rival volta pra mão dele e a vez é sua |

Cada talismã é dado + ganchos puros (`rules`, `onDeal`, `onPlayerPlay`, `extraTurn`, `onTioZeMiss`,
`batidaDamage`, `trancaTileValue`, `drawOptions`, `reveal`, `ability`). O reducer chama os ganchos
nos momentos certos (`engine/powers.js` faz a ponte). Dano direto pode nocautear no meio da rodada.

As regras de encaixe ganharam opções (`getPlacement` em `dominoLogic.js`): `wildSides` (Cristal),
`fuzzy` (Borracha), `steelZero` (Bucha de Aço) e `frozenSides` (Chumbo, que a IA do Tio Zé respeita).
Escolhas que dependem de você (Barbante, Giz) travam o jogo em `state.pending` até você decidir.

### Painel DEV (`src/components/DevPanel.jsx`)

Secreto: **3 toques em "VOCÊ"** durante o duelo (ou 3 toques no título BUXARIA, que libera um botão
"DEV" discreto ao lado da sua hotbar e na loja). O rival espera com o painel aberto.

- **Gerar pedra:** lado A e B (0–6) + aprimoramento → ADICIONAR À MÃO (puxa do dorme ou do Tio Zé;
  se a pedra já estiver na mesa, cria uma cópia).
- **Talismãs:** toque para equipar/remover na hora (máximo 4).
- **Rival da partida:** troca o adversário (recomeça a partida) e **VENCER PARTIDA** (vai direto à loja).
- **Recursos:** +10 moedas, resetar vidas, −1 vida do rival, esvaziar a mão dele, limpar a mesa,
  forçar tranca (contagem imediata).

## Arquitetura

```
src/
  engine/
    dominoLogic.js    regras puras: pedras, embaralhar, pontas, encaixe com rotação
                      automática, tranca, batida/dano, abertura, escada de compra
    boardLayout.js    grade da mesa em "U" (caminhos de cada ponta, sem zoom)
    gameReducer.js    estado do duelo e transições; emite eventos com `seq`
    powers.js         relíquias/peças aprimoradas aplicadas ao estado (regras, ganchos, revelações)
    effects.js        transições pequenas compartilhadas (moedas, dano direto, avisos)
    shop.js           vitrine da loja (raridade por região), bloqueios de compra, revenda
    save.js           foto da run para o CONTINUAR (e validação do que vem do storage)
    progress.js       localStorage: save, Livro de Boteco, opções e vibração
    rivalInfo.js      jeito de jogar e regras de cada rival (texto do mapa)
    gameFeedback.js   eventos → texto flutuante do +$3, falas e humor do rival, dica do jogador
    audioSynth.js     motor de som Web Audio: vozes por rival, trilhas por região, efeitos da mesa
  data/
    rarities.js       comum, raro, lendário, mítico (cor, revenda, peso no sorteio)
    enhancedTiles.js  as 5 peças aprimoradas (dados + ganchos)
    relics.js         os 15 talismãs (dados, ícones 12x12 em pixel art, ganchos por dono)
    campaign.js       as 3 regiões, os 18 nós, preços do reembaralhar e cura entre nós
    rivals.js         os 18 rivais (retratos 16x16, falas, estilo, regras, feltro)
    portraits.js      retratos dos rivais novos do 0.4
  ai/
    tioZeAI.js        decisão do Tio Zé + delay reflexivo de 700ms + falas
  components/
    DominoTile.jsx    pedra de osso envelhecido, chanfro 3D, pips em CSS Grid
    TableBoard.jsx    feltro verde-musgo, vinheta da lâmpada, caminho em "U"
    PlayerRack.jsx    mão em leque flutuante, seleção de pedras e botões de ação
    handFan.js        geometria do leque (posição, inclinação e descida de cada pedra)
    PauseMenu.jsx     pausa: continuar, som, opções, sair para o menu
    CampaignMap.jsx   trilha dos 18 nós com X de giz
    CollectionBook.jsx, OptionsPanel.jsx, MenuModal.jsx   telas do menu
    FloatingTexts.jsx textos que sobem da mesa (useFloats.js)
    RivalBench.jsx    o outro lado da mesa: retrato, hotbar e mão do rival
    RivalSpeech.jsx   balão da fala, letra a letra com a voz do rival
    RivalHand.jsx     leque do rival (virado, menor, pedras reveladas de frente)
    Hotbar.jsx        4 slots de talismã (seu, do rival, da loja)
    Shop.jsx          Loja Clandestina do Boteco
    InfoBalloon.jsx   balão do toque longo (useLongPress.js)
    DrawChoice.jsx    escolha da compra (Barbante no Dedo)
    DevPanel.jsx      painel de testes secreto
    RoundOverlay.jsx  resultado da rodada / fim do duelo
    TitleScreen.jsx   menu principal (destrava o áudio no iOS)
    PixelSprite.jsx, PixelHeart.jsx, sprites.js   pixel art em SVG
  App.jsx             loop principal: reducer, agenda do Tio Zé, sons, orquestra a UI
  pwa.js              bloqueio de pinça/zoom e registro do service worker
public/
  manifest.json, sw.js, icons/, splash/
scripts/generate-icons.mjs   gera os PNGs (sem dependências)
```

**Fluxo de dados:** a UI despacha ações (`PLAY`, `DRAW`, `DRAW_PICK`, `PASS`, `DISCARD`,
`SKIP_DISCARD`, `UNDO`, `TIO_ZE_ACT`, `NEW_RUN`, `LOAD_RUN`, `ENTER_NODE`, `NEXT_ROUND`, `OPEN_SHOP`,
`SHOP_BUY_RELIC`, `SHOP_BUY_TILE`, `SHOP_SELL_RELIC`, `SHOP_REROLL`, `LEAVE_SHOP`, `DEV`; `START_DUEL` e
`NEXT_MATCH` ficam como atalhos para testes) para um reducer puro. Toda
aleatoriedade (o baralho embaralhado e a `seed` dos sorteios) entra pela ação, então o motor é
determinístico e testável. O reducer emite eventos (`tilePlaced`, `bonus5`,
`heartLost`, `roundEnd`...) e o `App` transforma cada um em som, tremida e texto flutuante.

### Mesa em "U" e câmera dinâmica

O feltro é um "mundo" de 10 unidades de largura (unidade = lado curto da pedra), com
altura congelada no começo de cada rodada. A primeira pedra fica no centro da linha de baixo.
Cada ponta segue a serpentina da sua metade, sempre dentro do feltro:

1. base: do centro para a borda;
2. lateral: sobe pela margem;
3. topo: dobra 90° para dentro, em direção ao centro, deitando as pedras de novo;
4. se ainda precisar: desce pelo meio e fecha a volta por dentro.

- **Posições estáticas (sem teletransporte):** cada pedra é posicionada na ordem em que foi
  jogada (`seq`) e só olha para as que já estão na mesa. Uma pedra nova nunca move, gira nem
  deforma as antigas, e a altura do mundo não muda no meio da rodada (por exemplo, se a dica
  quebrar em duas linhas). Os testes conferem isso a cada jogada em centenas de duelos simulados.
- **Corrente enorme:** depois de lotar a própria metade, usa o espaço livre do resto do feltro.
  Em ~1% das rodadas (16+ pedras numa ponta) uma pedra vai para o espaço livre mais próximo.
- **Buchas sempre atravessadas:** em pé quando a linha corre na horizontal, deitadas nas
  pernas do U, centradas no encaixe. A regra fica em `tileOrientationOnBoard` e a `DominoTile`
  inverte os eixos quando `onBoard` e `isDouble`. Em corredor apertado a bucha encosta na
  ponta deslocada meia unidade.
- **Câmera:** sem zoom manual. Enquadra todas as pedras e as vagas, com zoom máximo no começo
  da rodada (pedra 96×48 px) e afastando conforme a trilha cresce.
- **Pontas abertas:** `scale-110 z-10`, borda pulsante e badge com o número livre em tamanho
  fixo na tela. Com uma pedra selecionada, a vaga vira alvo de toque.
- **Peso da bucha:** ao entrar, a bucha salta, bate e assenta (`tile-slam`), com anel de impacto,
  sombra projetada, pancada dupla de madeira mais grave e a mesa treme.

### Mão em leque

A mão flutua sobre o feltro, sem suporte de madeira. As pedras formam um arco
(`components/handFan.js`): com 7 pedras, 0°, ±8°, ±14°, ±20°, descendo nas pontas, cada uma
com sombra projetada (`drop-shadow(0 10px 8px rgba(0,0,0,.45))`) e uma flutuação lenta. A
pedra tocada sobe para fora do leque (24px, `scale(1.1)`), fica reta e ganha contorno; bucha
selecionada pulsa em amarelo. Mãos grandes encolhem e aproximam as pedras sem sair da tela.

### Som de boteco e vozes

Tudo sintetizado em `audioSynth.js` (`sound`, motor `SoundEngine`), sem arquivos de áudio:

- **Vozes "animalese":** cada rival fala letra a letra no balão, com um blip por letra no tom, na
  onda e no ritmo dele (`VOICE_PROFILES`: o Tio Zé é grave e rouco, a Dona Neide aguda e ligeira,
  o Marcão pesado em dente de serra, o Serginho atropela, o Comendador fala devagar...).
  Espaço e pontuação ficam em silêncio. Com o som desligado o texto continua aparecendo.
- **Trilhas por passo:** *botecoJazz* (menu e Boteco da Esquina), *sinucaFunk* (Clube da Sinuca) e
  *bossFight* (Submundo e mesas de chefe). Baixo em triângulo e acordes em senoide.
- **Mesa:** batida de madeira oca (mais grave na bucha); a jogada do rival soma um estalo seco de
  osso (SLAM). Ouro tilinta moedas, Cristal faz sino de vidro, Rubi um baque grave, Chumbo bigorna,
  Fantasma um sopro.
- **Controles:** o botão de som no topo liga/desliga tudo (lembrado entre sessões); OPÇÕES tem
  volume de efeitos e de música. Nada toca antes do primeiro toque (exigência do iOS).

### Tio Zé

Joga sempre que pode (nunca compra nem passa podendo jogar). Sem jogada, compra seguindo a escada
(só gasta coração com 3+). Prefere bater (Cruzada > Bucha > normal), descarregar buchas pesadas,
fechar múltiplos de 5, deixar pontas que ele consegue seguir e pontas que você parece não ter
(ele lembra dos seus passes e compras). Se você passou e a menor soma está com ele, ele passa
de propósito para trancar. Ele não vê a sua mão.
