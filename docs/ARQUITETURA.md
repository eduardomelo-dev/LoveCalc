# Doce Amor (LoveCalc): documentação do código

Este documento explica como o código do LoveCalc está organizado, como os dados andam entre o front-end e o
back-end, e onde mexer para acrescentar ou mudar alguma coisa. Para rodar o projeto, veja o [README](../README.md).

## Visão geral

```
navegador (frontend/)                                   servidor (backend/)
┌──────────────────────────────────────┐               ┌──────────────────────────────┐
│ index.html + styles.css              │               │ src/server.js   (porta 3000) │
│                                      │  fetch JSON   │ src/app.js      (Express)    │
│ js/app.js  ── telas, eventos, cenas ─┼──────────────▶│ src/rotas/*.js  (HTTP)       │
│   │                                  │◀──────────────┼ src/calculos/*.js (contas)   │
│   ├── js/livre.js (função digitada,  │               │ src/validacao.js             │
│   │     usa vendor/mathjs)           │               └──────────────────────────────┘
│   ├── js/api.js   (chamadas à API)   │
│   ├── js/math.js  (contas locais)    │       app desktop (desktop/): Rust + Tauri abre
│   │                                  │       uma janela WebView2 com estes mesmos arquivos
│   ├── js/graph.js (plano cartesiano) │
│   ├── js/cursor-orchestra.js + cursor-path.js (cursores 3D da abertura)
│   └── js/dicas.js (dicas de cada aba)│
└──────────────────────────────────────┘
```

Com o math.js carregado, **cada aba é "digite a sua f(x)"**: a conta é feita no navegador pelo `livre.js`, que
identifica o tipo da função, a regra de derivação ou integração e o caso do limite. As funções prontas antigas
(`math.js` e a API) ficam de reserva, caso o math.js não carregue.

As funções prontas existem nos dois lados, com as **mesmas fórmulas e os mesmos textos**. O front pergunta ao servidor
quando ele está no ar e faz as contas sozinho quando não está. Assim a calculadora nunca para no meio da
apresentação.

## Front-end (`frontend/`)

### `js/app.js`: a tela

É o único arquivo que mexe no DOM. Está dividido em blocos marcados com `// ─────────`:

| Bloco | O que faz |
|---|---|
| `ZONAS_FUNCAO` / `LEGENDA_FUNCAO` | O que cada tipo de função desenha além da curva: vértice, assíntota, triângulo "anda 1, sobe 3". |
| `MODULOS` | Uma entrada por aba (`funcoes`, `limites`, `derivadas`, `integrais`). Cada uma define `opcoes`, `campos` (com limites mínimo e máximo) e `calcular(id, valores, conta)`, que transforma o resultado da conta em tudo o que aparece na tela: expressão, valor, nota, passos, dados, tabela, gráfico e legenda. |
| `CONTAS_LOCAIS` / `fazerConta` | Decide de onde vem a conta: `CONTAS_API` (servidor) ou `math.js` (navegador). Se a API falhar, volta para o local e avisa no visor. |
| `calcular()` | Lê e valida os campos, pede a conta, descarta respostas atrasadas (contador `pedido`) e desenha o resultado. |
| `animarGrafico()` / `quadroCena()` | Animações do gráfico e as três cenas didáticas: pontos se aproximando do limite, secante virando tangente e retângulos de Riemann. A narração da cena vai para `#visor-cena`, uma linha própria que não apaga a explicação. |
| `LIVRE`, `CAMPOS_LIVRES`, `CONTAS_LIVRES`, `TELAS_LIVRES` | A função livre: campos (f(x) e números), contas (livre.js) e a tela de cada aba. Um laço no fim troca as opções de cada módulo por "Função livre". |
| `linhaTipo()` | Os chips do visor: "Tipo" e "Regra" (derivadas, integrais) ou "Caso" (limites). |
| `TIPOS` / `EXEMPLOS` | Coluna da esquerda: na aba Funções, o painel de tipos que acende o tipo identificado; nas outras, exemplos de um clique. |
| `SIMBOLOS` | Botões que inserem x², √, \|x\|, sen, ln e eˣ onde está o cursor. |
| `aplicarTelao()` | Modo telão (tecla F, botão ou `?telao`): só a barra da função, o visor e o gráfico, grandes. |
| eventos | Abas (clique, setas, teclas 1-4 e `#aba` no endereço, que acompanha a aba), exemplos, símbolos, campos, arrastar no gráfico, botões Telão, Animações e GitHub (no app desktop, abre o navegador). |

O objeto que `calcular(id, valores, conta)` devolve é o "contrato" interno da tela:

```js
{
  expressao: "f′(1)",          // linha de cima do visor
  valor: "3", numero: 3,       // resultado (numero = null quando o resultado é texto, ex.: "sen(x) + C")
  texto: false,                // true para resultado em texto
  nota: "Regra: …",            // explicação curta embaixo do resultado
  erro: undefined,             // mensagem quando a conta não existe (ex.: x = −2 no quociente)
  passos: ["…"], dados: [["rótulo", "valor", ehFormula]], tabela: { titulo, cols, linhas, atual },
  grafico: { f, range, …zonas }, legenda: [["papel", "texto"]],
  cena: { tipo: "secante" | "aproximar" | "infinito" | "riemann", … },
  arrastar: { campos: ["x"], alvo: "ponto" | "buraco" | "bordas" } | null,
}
```

### `js/api.js`: chamadas ao back-end

Uma função por rota em `CONTAS_API`, cada uma devolvendo o mesmo formato da conta local. Detalhes:

- `API` vem de `globalThis.LOVECALC_API` ou vale `http://localhost:3000/api`;
- cada pedido tem um tempo limite de 2 s (`AbortController`);
- HTTP 422 (a conta não existe) vira `{ ok: false, erro }`, igual ao `math.js`; outros erros sobem e o app usa a conta local;
- o back manda infinito como `null`, e o front converte em `NaN`.

### `js/livre.js`: função digitada

`criarLivre(math)` recebe o math.js (no navegador, `globalThis.math` de `vendor/mathjs/math.js`; nos testes,
o pacote `mathjs`) e devolve:

| Função | O que faz |
|---|---|
| `analisar(texto)` | `normalizar` troca a escrita de sala (sen, tg, ln, log, 2,5, x², \|x\|, √) pela do math.js, lê e confere que só há a variável x e funções conhecidas. Devolve `{ node, f, texto }`. |
| `classificar(a)` | Tipo da função; para polinômios usa o grau (afim, quadrática com vértice, cúbica…). |
| `derivar(a, x₀)` | Regra principal (a última operação da expressão), todas as regras usadas, f′(x) escrita e f′(x₀). Polinômios saem escritos por coeficientes (`6x − 5`). |
| `primitiva(a)` | Primitiva pelas regras de `primitivaDe`, aceita só se F′ = f em vários pontos. Polinômios por coeficientes (`x³/3 − 2x² + 3x + C`). |
| `integrar(a, a, b)` | F(b) − F(a) quando há primitiva, senão Simpson adaptativo; recusa integral imprópria. |
| `limite(a, a)` | Aproxima pelos dois lados (0,1 até 10⁻⁷), escolhe a aproximação mais estável e acelera a convergência lenta (Aitken). |

Cuidados que os testes pegaram: o `math.simplify` trava em potências com x na base e no expoente, então
`simplificar` só chama o simplify em expressões pequenas e sem x no expoente; o Simpson adaptativo tem teto de
avaliações (senão um ponto sem valor faria a divisão não parar).

### `js/math.js`: contas locais

Funções puras, sem DOM, testadas em `tests/math.test.js`:

- `FUNCOES`, `calculateFunction`, `tabelaFuncao`: 5 tipos de função;
- `LIMITES`: 3 casos (removível, não existe, no infinito). Os textos escrevem o sinal certo (`x + 3`, não `x − −3`);
- `DERIVADAS`, `calcularDerivada`, `passoDerivada`: 6 regras. A conferência é feita por diferença central, e o passo encolhe perto de um polo (`polo: -2` no quociente);
- `INTEGRAIS`, `calcularIntegral`, `simpson`, `subdivisoes`: 5 primitivas e 1 integral definida. Simpson usa pelo menos 200 fatias e no máximo 0,025 de largura por fatia;
- `lerNumero`: lê "2,5", "−3", " 10 " e devolve uma mensagem em português quando o valor não serve.

### `js/graph.js`: plano cartesiano

Canvas puro, sem biblioteca. `drawGraph(canvas, opcoes)` desenha nesta ordem:

1. grade e eixos;
2. área com sinal;
3. assíntotas;
4. curva;
5. tangente e triângulo de inclinação;
6. pontos;
7. rótulos;
8. cenas.

As opções de "zona" são as que explicam o resultado sem depender da animação:

| Opção | Onde aparece | O que mostra |
|---|---|---|
| `area: { a, b, rotulos }` | Integrais | Parte acima do eixo em azul e abaixo em laranja, com os valores (`areasComSinal`) e os rótulos `a =` e `b =`. |
| `inclinacao: { x0, y0, m }` | Derivadas, função afim | Triângulo com Δx = 1 e Δy = m. |
| `assintotasH`, `assintotasV` | Exponencial, limite no infinito, quociente | Linhas tracejadas com rótulo. |
| `limite: { a, L, esquerda, direita, existe, rotulo }` | Limites | Guias até x = a e y = L, valores pela esquerda e pela direita. |
| `guias`, `marcas` | Funções | Linhas do ponto até os eixos e vértice ou bico rotulado. |

As cores de cada papel vêm de variáveis CSS (`--g-curva`, `--g-reta`, `--g-area-pos`…), lidas em `cores()` no
`app.js`. Para mudar a paleta do gráfico, basta mexer no `styles.css`.

### `styles.css`

Os tokens ficam em `:root`. O tema é claro, porque o telão da sala apaga fundos escuros, e o visor é escuro,
para a resposta saltar à vista. Todos os textos passam WCAG AA. O layout tem 3 colunas no notebook, 2 até
1240 px e 1 coluna no celular; no celular, o campo de valor fica logo abaixo do resultado.

## Back-end (`backend/`)

| Arquivo | Papel |
|---|---|
| `src/server.js` | Só liga a porta (`PORT`, padrão 3000). |
| `src/app.js` | Express: CORS para `http://localhost:4173`, JSON, rotas, 404 e tratamento de erros (400, 422 e 500). |
| `src/validacao.js` | `lerCorpo`, `lerOpcao`, `lerNumero` (−1000 a 1000) e a classe `ErroApi`. |
| `src/rotas/*.js` | Uma rota por módulo: só lê o corpo, valida e chama a conta. |
| `src/calculos/*.js` | As contas, iguais às do `math.js`. |

O contrato completo (entrada e saída de cada rota) está em [`backend/README.md`](../backend/README.md).

### Quem fez cada parte

| Parte | Autor (GitHub) |
|---|---|
| Front-end, contrato da API, ligação front ↔ API, revisão visual | `eduardomelo-dev` |
| Front-end, escolha do tema e do nome "Doce Amor" | Layza (`layzathalya10-spec`) |
| Estrutura do back, `/api/saude`, funções, limites, validação e testes | `toiin` (PR #1) |
| Derivadas e integrais no back | `Andre-Ember` |

## Aplicativo desktop (`desktop/`)

O mesmo front-end empacotado como programa do Windows com [Tauri 2](https://tauri.app):

| Arquivo | Papel |
|---|---|
| `copiar-front.mjs` | Antes de compilar, copia do `frontend/` só o que roda (`index.html`, `styles.css`, `js/`, `assets/`, `vendor/`) para `desktop/dist/`. |
| `src-tauri/src/main.rs` | Programa em Rust: abre a janela com a página embutida e registra o plugin `opener`. |
| `src-tauri/tauri.conf.json` | Nome, versão, janela e instaladores (NSIS pt-BR por usuário e MSI). |
| `src-tauri/capabilities/default.json` | Permissões: a página só pode pedir para abrir o endereço do repositório. |
| `src-tauri/Cargo.toml` | Dependências Rust com versões fixas e perfil de release otimizado para tamanho. |

No app, `app.js` detecta `window.__TAURI__` e faz o botão do GitHub abrir o navegador padrão. Como não há
servidor, a API não responde e tudo roda no navegador embutido. Para compilar e publicar, veja
[`desktop/README.md`](../desktop/README.md).

## Testes

| Onde | Comando | O que cobre |
|---|---|---|
| `frontend/tests/` (math, graph, cursores) | `cd frontend && npm install && npm test` | Contas, gráfico (`sample`, `autoRange`, `niceStep`) e trajetórias dos cursores. |
| `frontend/tests/livre.test.js` | idem | Função livre: leitura em português, tipo, regra, derivada contra Richardson, primitiva derivada de volta, integral contra Gauss-Legendre, limites e 400 expressões aleatórias. |
| `frontend/tests/professor.test.js` | idem | A lista clássica de Cálculo I (limites notáveis, derivadas, integrais e tipos) com o gabarito. |
| `frontend/tests/auditor.test.js` | idem | Os erros que o agente `auditor-calculo` e as revisões Impeccable acharam, para não voltarem. |
| `.claude/agents/auditor-calculo.md` | no Claude Code | Agente professor de Cálculo que confere fórmulas e testa o sistema; entrega um relatório. |
| `backend/tests/api.test.js` | `cd backend && npm test` | Rotas, erros 400/422 e CORS. |
| `backend/tests/paridade.test.js` e `derivadas-integrais.test.js` | idem | Mesmos números do front em vários pontos. |
| `backend/tests/extremos.test.js` | idem | Mais de 560 conferências com valores de −1000 a 1000, minúsculos, zero, −0, colados no polo e intervalos invertidos, além da conferência numérica em intervalos longos. |

## Como acrescentar…

**Um tipo de função, regra ou caso novo**
1. Acrescente a entrada em `frontend/js/math.js` (por exemplo, em `DERIVADAS`) e a mesma em `backend/src/calculos/`.
2. Se ele tiver zonas especiais no gráfico, ligue-as no `calcular` do módulo em `app.js` (ou em `ZONAS_FUNCAO`).
3. Rode os dois `npm test`. Os testes de paridade e de extremos já percorrem todas as chaves.

**Uma zona nova no gráfico**
1. Desenhe-a em `drawGraph` (`graph.js`), na camada certa: atrás da curva para preenchimentos, depois dos pontos para rótulos.
2. Crie a cor como `--g-…` em `styles.css` e leia-a em `cores()`.
3. Passe a opção no `grafico` devolvido pelo módulo.

## Decisões

- **Canvas próprio em vez de biblioteca.** Bibliotecas como function-plot e JSXGraph fazem tangente e área, mas o
  projeto precisa funcionar offline no telão, sem dependências, e com cenas didáticas específicas (secante
  virando tangente, Riemann de 2 a 64 e pontos laterais). São cerca de 300 linhas de canvas, cobertas por testes.
- **Contas duplicadas no front e no back.** É o que deixa a calculadora funcionar mesmo com o servidor fora do
  ar. Os testes de paridade garantem que os dois lados não se afastem.
- **Arrastar usa a conta local.** O ponto acompanha o mouse sem esperar a rede; ao soltar, a conta volta para o servidor.
