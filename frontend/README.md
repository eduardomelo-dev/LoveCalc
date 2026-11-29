# LoveCalc — front-end

Calculadora didática de Cálculo Diferencial e Integral, numa tela só com quatro abas: **Funções**, **Limites**,
**Derivadas** e **Integrais**. Feita em HTML, CSS e JavaScript puros, sem dependências e sem internet
(o Three.js dos cursores animados fica copiado em `vendor/`).

![Calculadora na aba Funções: visor com Q(10) = 36 e gráfico com o vértice da parábola](docs/preview.png)

## Como rodar

Os módulos JavaScript precisam de um servidor local (abrir o `index.html` direto não funciona):

```bash
cd frontend
python -m http.server 4173
```

Depois acesse `http://localhost:4173`.

## Testes

```bash
cd frontend
npm test
```

São 277 testes (`node --test`; antes, `npm install` traz o math.js usado nos testes): contas de `math.js`, desenho do gráfico, cursores, a função livre (`livre.test.js`), a lista de exercícios do professor (`professor.test.js`) e os erros achados pelo auditor (`auditor.test.js`).

## O que tem na tela

- **Controles** (esquerda): escolha do tipo, da regra ou do caso, e os valores de entrada, com validação.
- **Visor**: expressão, resultado grande e explicação curta. Uma linha extra narra a cena do gráfico, e outra diz se a conta veio do servidor ou do navegador.
- **Gráfico**: plano cartesiano próprio em canvas. Além das cenas didáticas (pontos se aproximando no limite,
  secante virando tangente, retângulos de Riemann), ele mantém fixas as **zonas** que provam o resultado:
  área acima do eixo em azul e abaixo em laranja, com os valores; triângulo de inclinação Δx = 1 / Δy = f′(x₀);
  assíntotas rotuladas; vértice; guias do ponto até os eixos; valores pela esquerda e pela direita nos limites.
  Dá para arrastar o ponto, o buraco e as bordas da área.
- **Como foi calculado** (direita): passos, valores, conferência numérica e uma **dica** do assunto.
- **Animações**: cursores 3D montam a tela na abertura. O botão "Animações" liga e desliga tudo.
- Atalhos: teclas 1–4 trocam de aba.

## Estrutura

```
index.html             tela única (abas, controles, visor, gráfico, detalhes)
styles.css             tema claro para o telão, visor escuro; cores e papéis do gráfico no :root
js/app.js              interface: abas, validação, visor, gráfico, dicas
js/math.js             contas (puras, sem DOM), usadas quando a API não responde
js/api.js              chamadas à API do back-end
js/livre.js            função livre: lê a f(x) digitada, identifica tipo e regra, deriva, integra e calcula limites
vendor/mathjs/         math.js 15.2.0 (Apache-2.0), copiado para funcionar offline
js/graph.js            desenho do plano cartesiano (canvas 2D)
js/dicas.js            dicas de cada aba
js/cursor-*.js         cursores animados (Three.js)
assets/marca/          logo e símbolo em SVG
docs/                  guia de identidade visual e imagem de prévia
tests/                 testes com node --test
```

## Identidade visual

O nome "Doce Amor" vem do jogo *Amor Doce*, de que a Layza gosta. Ela escolheu o tema junto com o Eduardo e
fez o front-end com ele; a pegada mais feminina é uma homenagem a ela, a única menina da sala.

O símbolo é um coração preenchido pelas barras de uma soma de Riemann. Logo, cores, tipografia e regras de uso
estão em [`docs/identidade-visual.html`](docs/identidade-visual.html) (abra pelo servidor local).

## Integração com o back-end

Ao abrir, o app pergunta `GET /api/saude` em `http://localhost:3000/api`. Com a API no ar, as contas vão para
o servidor (`js/api.js`); sem ela, ficam em `js/math.js`. Enquanto você arrasta no gráfico, a conta é local,
para o ponto acompanhar o mouse. O contrato está em [`../backend/README.md`](../backend/README.md), e o mapa
do código, em [`../docs/ARQUITETURA.md`](../docs/ARQUITETURA.md).
