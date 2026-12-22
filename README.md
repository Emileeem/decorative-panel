# Painelê — Estúdio de painéis

Aplicação local para criar, enquadrar e imprimir painéis decorativos em várias folhas. React + Vite, JavaScript, MUI, React Konva, pdf-lib, PDF.js e vite-plugin-pwa. Não há backend, autenticação, telemetria ou processamento remoto.

## Executar

Recomendado: **Node.js 24 LTS** (ou 22.18+), npm e um navegador moderno. Playwright é usado nos testes de navegador. Os módulos Workbox já presentes no projeto foram declarados como dependências diretas para controlar a atualização segura da PWA.

```sh
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite. Para testar o modo offline, use a versão de produção:

```sh
npm run build
npm run preview
```

O service worker é ativado apenas no build de produção. Aguarde a instalação e o cache inicial antes de ficar sem internet. A PWA requer HTTPS ou localhost. Depois do primeiro carregamento completo, editor, arte de exemplo, worker, fontes, CMaps, codecs do PDF.js e geração de PDF estão disponíveis offline. Imagens importadas não entram no cache, no localStorage ou no IndexedDB. Fechar/recarregar a página descarta a sessão.

## Usar

1. Importe PNG, JPG/JPEG, WEBP, SVG independente ou PDF. Em um PDF multipágina, selecione a página.
2. Escolha redondo, quadrado, retangular ou romano. Informe medidas finais em centímetros, inclusive com vírgula decimal. Há predefinições de 30 a 150 cm e dimensões personalizadas de 1 a 1.000 cm.
3. Arraste a imagem, ajuste o zoom, gire, espelhe e escolha a cor do fundo. No celular, amplie com dois dedos. “Preencher” cobre o painel e “Imagem inteira” mostra toda a imagem sem deformação. Centralização e restauração estão na barra do editor.
4. Configure papel, orientação, margens, sobreposição e acabamento. A4, orientação automática, margens de 5 mm, sobreposição de 5 mm e distribuição centralizada são os padrões. Desative “Centralizar distribuição das folhas” para começar a grade no canto superior esquerdo.
5. Abra “Prévia de impressão”. As faixas lilás representam conteúdo repetido entre folhas. Toque em uma folha ou miniatura para inspecioná-la.
6. Gere e baixe o PDF. O guia de montagem é opcional e acrescenta uma folha no papel selecionado.

No Android, o botão “Instalar” aparece quando o navegador permitir. No iOS/iPadOS, use Safari → Compartilhar → Adicionar à Tela de Início. Não é necessário instalar para usar.

## Atualização automática da PWA

A versão de produção verifica atualizações ao abrir o aplicativo, ao voltar ao primeiro plano (`visibilitychange`, foco e `pageshow`), ao reconectar à internet e, como complemento, a cada cinco minutos enquanto estiver visível e online. Verificações simultâneas são agrupadas. O registro usa o mesmo `sw.js` e o mesmo escopo, com `updateViaCache: 'none'`, sem precisar reinstalar ou limpar o cache.

1. **Download completo antes da troca:** o Service Worker usa `injectManifest` e precache do Workbox para baixar todos os arquivos necessários ao editor e ao modo offline. Confere também se o HTML recebido corresponde ao identificador do build. Um download incompleto ou HTML antigo temporariamente servido pela CDN impede a ativação; o aplicativo atual continua funcionando, inclusive offline. A revisão de HTML rejeitada é removida para permitir nova tentativa automática.
2. **Sem painel em edição:** a nova versão é aplicada automaticamente após ficar pronta, com um recarregamento para carregar os arquivos da mesma versão.
3. **Com trabalho não salvo:** aparece **“Uma nova versão do Painelê está disponível”**, com **“Atualizar agora”** e **“Depois”**. “Atualizar agora” abre uma confirmação explicando que o recarregamento descarta a sessão. “Continuar editando” cancela a troca. “Depois” mantém a versão atual e oculta o aviso até voltar ao aplicativo ou chegar uma versão diferente.
4. **O que conta como edição:** uma imagem ou PDF importado, seleção de página pendente, importação/exportação em andamento e alterações de formato, medidas, impressão ou enquadramento. Baixar o PDF não salva um projeto editável: a sessão ainda exige confirmação antes de ser descartada. Durante importação/exportação, a atualização fica bloqueada.
5. **Mais de uma janela:** antes de ativar, o worker consulta todas as janelas do Painelê no mesmo escopo. Todas precisam estar sem edição ou ter confirmado o descarte da edição atual. A interface é temporariamente bloqueada durante essa preparação. Uma janela em edição ou sem resposta, por exemplo suspensa pelo sistema, adia a troca e libera as demais para continuar trabalhando. Retome ou feche a outra janela para concluir. Um consentimento deixa de valer se o painel for modificado novamente.
6. **Cache e recarregamento:** arquivos obsoletos são removidos somente na ativação segura. O precache mantém as revisões ainda em uso enquanto a atualização espera. O cliente recarrega ao receber o controlador da nova versão; há proteção em memória e no `sessionStorage` contra recarregamentos repetidos da mesma atualização. Somente o identificador da atualização é armazenado, nunca a imagem ou o painel.

O aplicativo também pede confirmação nativa ao sair/recarregar manualmente uma sessão com trabalho não salvo, quando o navegador oferece esse recurso. A confirmação dentro do Painelê é usada antes de atualizações que descartam uma edição.

### Limitações e compatibilidade da atualização

- Usa Service Worker, Cache Storage, MessageChannel e eventos normais de ciclo de vida, sem depender de instalação Android, sincronização em segundo plano ou BroadcastChannel. Requer HTTPS ou localhost e um navegador moderno com essas APIs. A mesma implementação atende navegador desktop, Android e Safari/PWA do iOS.
- O sistema pode suspender ou encerrar uma PWA fechada, especialmente no iOS. Não há execução garantida em segundo plano: a verificação ocorre quando ela volta a ficar ativa com internet. A propagação do GitHub Pages/CDN e a conexão podem adiar a disponibilidade de uma nova versão; o app tenta novamente nas próximas verificações.
- Na migração da implementação anterior, o código de atualização só passa a valer depois que o dispositivo receber esta primeira versão. Uma PWA/janela antiga ainda aberta pode precisar ser fechada e reaberta normalmente para o worker anterior liberar a ativação. Conclua a edição/baixe o PDF antes de fechar uma versão antiga, pois ela ainda não contém a nova proteção. Não é necessário apagar dados, reinstalar ou mudar configurações do celular.
- O aviso nativo `beforeunload` não é garantido em encerramentos pelo sistema e em todos os fluxos mobile. Não há persistência de projetos nesta versão: encerrar o processo pode perder a sessão, independentemente das atualizações.
- O navegador/sistema pode remover armazenamento por falta de espaço ou políticas de privacidade. Offline depende do cache ter sido concluído e mantido pelo dispositivo. Uma atualização não remove esse cache antes de a nova versão estar pronta.
- A troca entre builds e os fluxos offline são testados em Edge/Chromium. Instalação, suspensão/retomada e encerramento pelo sistema ainda precisam de validação em aparelhos Android/iOS reais; não foi realizado teste físico nesses dispositivos.

Referências técnicas: [ciclo de vida do Workbox](https://developer.chrome.com/docs/workbox/service-worker-lifecycle/) e [Service Worker com injectManifest](https://vite-pwa-org.netlify.app/guide/inject-manifest).

## Precisão de impressão

O estado do editor é independente da tela: centro em coordenadas normalizadas, escala uniforme, rotação e espelhamento. Editor, prévia e PDF usam a mesma geometria e transformação. O arquivo original é mantido durante a sessão.

- `1 cm = 10 mm`; `1 polegada = 25,4 mm = 72 pontos PDF`.
- Área útil: `papel − 2 × margem` em cada eixo.
- Passo entre folhas: `área útil − sobreposição`.
- Colunas/linhas: `max(1, ceil((dimensão do painel − sobreposição) / passo))`.
- A orientação automática compara o número de folhas que efetivamente intersectam o formato. Em empate, prefere a menor grade; persistindo empate, retrato.
- A cobertura da grade é `área útil + (quantidade − 1) × passo` em cada eixo. Com a centralização ativada, a origem das folhas é `−(cobertura − tamanho do painel) / 2`: a sobra é repartida entre esquerda/direita e topo/base. O enquadramento da imagem, a escala, as margens e os passos de sobreposição permanecem iguais. A mesma origem é usada na prévia geral, nas folhas individuais, no guia e no PDF.
- A centralização mantém a quantidade mínima de linhas/colunas. Folhas completamente externas ao formato são eliminadas após o deslocamento. Em formatos curvos, pode mudar quais folhas contêm arte: um redondo de 80 cm usa 15 folhas centralizadas e 14 com origem no canto, pois a distribuição simétrica faz todos os cantos da grade mínima 5 × 3 intersectarem o painel. Folhas não são eliminadas apenas porque a própria arte é branca.
- Sobreposição repete a mesma área da fonte, sem acrescentar espaços ao painel montado.
- Marcas e números ficam nas margens, fora da área útil; com margens menores que 1 mm são omitidos.
- As marcações incluem “Corte aqui” e “Cole aqui”, na prévia individual e no PDF. Preserve as abas brancas “Cole aqui” à direita/embaixo para fixar a próxima folha e recorte as bordas “Corte aqui”. A indicação de colagem aparece apenas com sobreposição e uma folha vizinha existente. Em “Opções de acabamento”, a opção “Marcações: corte aqui e cole aqui” ativa esses textos junto às marcas.
- O romano tem base reta, laterais verticais e arco superior. Se a altura for menor que metade da largura, o topo é semielíptico para respeitar as dimensões informadas.

Exemplos com A4, margens de 5 mm, sobreposição de 5 mm e centralização ativada:

| Painel | Folhas de arte | Grade |
| --- | --- | --- |
| Redondo 50 cm | 6 | 3 × 2 |
| Redondo 80 cm | 15 | 5 × 3 |
| Quadrado 100 cm | 24 | 6 × 4 |
| Romano 60 × 100 cm | 16 | 4 × 4 |

**Imprima em escala de 100% / tamanho real, sem “Ajustar à página” ou “Encolher”.** Selecione o papel e a orientação do resumo, desative frente e verso, recorte as margens e alinhe as faixas repetidas. O contorno do painel é a referência da medida final.

## Qualidade e memória

- PNG e JPEG são incorporados a partir dos bytes originais, sem redimensionamento ou nova compressão com perdas; o mesmo objeto de imagem é reutilizado nas folhas. A orientação EXIF de fotos JPEG é considerada na exportação.
- WEBP é convertido em PNG nas dimensões originais. A conversão requer memória proporcional à imagem, sem usar a resolução do editor.
- PDFs usam PDF.js somente na prévia. Na exportação, pdf-lib incorpora a página original como um objeto PDF, preservando vetores e imagens, normalizando CropBox e rotação. Não é uma captura de tela.
- SVGs são renderizados diretamente da fonte a **300 DPI por folha**. Não há conversor SVG genérico vetorial na pdf-lib. Não é usado o canvas do editor nem um canvas do painel inteiro.
- DPI efetivo de imagens raster: `25,4 / escala em mm por pixel`. Zoom e enquadramento entram no cálculo. Abaixo de 100 DPI é baixa resolução; 100–149 é aceitável à distância; 150–299 é boa; 300+ é excelente. São referências, não garantia da qualidade original. O aviso não bloqueia exportação.
- Para SVG/PDF não há um DPI único. PDFs podem conter imagens internas com baixa resolução; a aplicação informa essa possibilidade, sem prometer resolução vetorial para esses elementos.
- O processamento é sequencial, uma folha por vez, com progresso. Por proteção de memória, a grade é limitada a 600 posições, e cada folha SVG a 24 milhões de pixels. PDFs extensos ainda acumulam dados em memória até o download.

## Testes

```sh
npm test
npm run lint
npm run build
npm run test:e2e
```

`npm test` usa o test runner nativo do Node. Cobre unidades, margens, sobreposição, continuidade, cobertura dos formatos, remoção de cantos vazios, orientação automática, proporção, rotação, espelhos, DPI, dimensões reais das páginas e preservação de PDFs vetoriais. Inclui os quatro cenários da tabela e imagens horizontais, verticais, de baixa e alta resolução. A centralização é testada em todos os formatos, papéis e orientações, com e sem sobreposição: sobras simétricas, mesma grade mínima, cobertura sem lacunas, escala e enquadramento preservados, uma única folha e restauração do comportamento antigo.

Os testes de navegador usam Playwright com **Microsoft Edge instalado**, sem baixar um navegador adicional. A configuração inicia a prévia de produção na porta 4173 e o Vite na 5173; mantenha essas portas livres. Em outro sistema, instale Edge ou ajuste `channel` em `playwright.config.js` para o navegador disponível. O arquivo `tests/harness.html` só é servido no desenvolvimento e não integra o build.

Os testes verificam importação, seleção de página de PDF, ferramentas, entrada decimal, download real, medidas do PDF, ausência de overflow em 320, 390, 768 e 1024 px, recarregamento e exportação offline. A comparação de pixels renderiza o PDF com PDF.js e confere o resultado com o enquadramento esperado, incluindo giros, espelhos e orientação EXIF.

Os testes de atualização criam dois builds reais em uma pasta temporária e um servidor local com subpasta, simulando a publicação de uma versão seguinte. Cobrem atualização automática, adiamento, confirmação de descarte, várias janelas, aviso de recarregamento manual, limpeza de revisões antigas, reconexão, falha de precache e HTML antigo da CDN seguido de recuperação automática. Não acessam nem publicam no GitHub. A pasta temporária própria é removida ao terminar. Para executar somente esses testes: `npm run test:e2e -- tests/browser/pwaUpdates.spec.js`.

Capturas e rastros ficam em `test-results/`, ignorado pelo Git.

Verificação realizada: **44 testes de unidades/PDF/atualização e 17 testes de navegador aprovados**, ESLint e build de produção concluídos com sucesso. Os testes de navegador verificam as prévias com a opção ligada/desligada, preservação do enquadramento, textos de corte/colagem no PDF baixado, comparação de pixels dos PDFs PNG/SVG com zoom e giro e troca real entre duas versões da PWA. Atualização, recuperação de falhas e uso offline foram validados em subpasta, simulando os caminhos do GitHub Pages. Os testes foram executados em Edge/Chromium; validação física em Android/iOS permanece pendente.

### Validação física ainda necessária

Não foi usada uma impressora física. Antes da produção de uma decoração:

1. Imprima uma referência conhecida em 100% e meça com régua para conferir a escala real do driver.
2. Monte um painel redondo de 50 cm e confirme diâmetro, continuidade e sobreposição com régua/fita métrica.
3. Confirme que sua impressora respeita a margem escolhida e consegue imprimir as marcas.
4. Avalie cores, nitidez, alinhamento, recorte e tolerâncias de montagem no papel usado.
5. Valide instalação e download em aparelhos Android/iOS reais. Os testes de responsividade no navegador não substituem todos os comportamentos de um aparelho físico.

## Publicar no GitHub Pages

O workflow `.github/workflows/deploy.yml` publica automaticamente a cada **push na branch `main`** e também aceita acionamento manual (`workflow_dispatch`). As etapas `npm ci`, testes, ESLint e build precisam passar antes da publicação; em caso de falha, a versão publicada anteriormente permanece disponível.

Para ativar a publicação no repositório:

1. Autorize/faça commit e push dos arquivos para o repositório do GitHub.
2. Em Settings → Pages → Build and deployment, selecione **GitHub Actions**.
3. Envie as alterações para `main`; o fluxo “Publicar no GitHub Pages” inicia automaticamente. Os próximos pushes na `main` seguem o mesmo caminho.
4. Para publicar manualmente, abra Actions → “Publicar no GitHub Pages” → “Run workflow”, selecionando a branch desejada.
5. O workflow instala com `npm ci`, executa testes, ESLint e build, e publica `dist/`. A versão usa o SHA do commit para identificar o build; localmente, usa a data do build. Para testes reproduzíveis, `PAINELE_BUILD_ID` permite definir esse identificador.

O workflow define `VITE_BASE_PATH=/<nome-do-repositório>/`. Para um repositório `usuario.github.io` ou domínio próprio, altere esse valor para `/`. O Vite aplica a base aos assets, ao worker do PDF.js, ao registro do service worker e ao manifest. Recursos auxiliares do PDF.js são emitidos localmente em `pdfjs/` e precacheados; não há dependências por CDN.

Para conferir uma subpasta localmente no PowerShell:

```powershell
$env:VITE_BASE_PATH = '/decorative-panel/'
npm run build
npm run preview
# Abra http://localhost:4173/decorative-panel/
Remove-Item Env:VITE_BASE_PATH
```

Em sistemas POSIX, use `VITE_BASE_PATH=/decorative-panel/ npm run build`.

## Organização

```text
src/
  components/  Controles, editor Konva, prévias e diálogos
  pages/       Composição do estúdio
  hooks/       Estado do editor, arquivos e instalação da PWA
  services/    Importação, conversão raster e geração/download do PDF
  utils/       Unidades, formas, paginação, transformação, DPI e EXIF
  constants/   Formatos, papéis, padrões e limites
  assets/      Arte de exemplo local
public/        Ícones próprios
scripts/       Gerador reproduzível dos ícones PNG
tests/         Testes unitários, PDF e navegador
```

Para regenerar ícones: `node scripts/generate-icons.mjs`.

## Limitações técnicas

- SVG independente, sem scripts, HTML embutido ou recursos/fontes externos. Textos SVG usam as fontes disponíveis no dispositivo; converta textos em curvas para uma aparência portátil.
- PDFs protegidos por senha, corrompidos ou recursos não suportados devem ser exportados novamente em uma ferramenta apropriada. Campos e anotações precisam estar achatados antes da importação. O editor usa a aparência do conteúdo base, sem widgets interativos.
- SVG rasterizado a 300 DPI, WEBP convertido em PNG e imagens originais muito grandes podem exigir bastante memória. Não existe aumento de resolução por IA.
- Sem persistência de projetos nesta versão; a edição termina ao recarregar. Atualizações da PWA aguardam confirmação antes de descartar uma edição; sessões sem edição são atualizadas automaticamente.
- Cores dependem do navegador, do PDF, do driver, da tinta e do papel. Não há gerenciamento de perfis de impressão profissional.
