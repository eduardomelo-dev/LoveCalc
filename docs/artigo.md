# Doce Amor: uma calculadora de Cálculo que diz o tipo da função e mostra por que a resposta está certa

*Projeto da disciplina de Cálculo Diferencial e Integral, Engenharia de Software, 1º período. Autores: Eduardo Melo, Layza, toiin e Andre-Ember.*

![Doce Amor na aba Derivadas, em modo telão](img/telao-derivadas.png)

## Resumo

O **Doce Amor** é uma calculadora didática de Cálculo Diferencial e Integral. A pessoa digita uma função como
escreve na lousa e a calculadora identifica o **tipo** da função, a **regra** usada (produto, quociente, cadeia…),
o **caso** do limite e a **resposta**, sempre acompanhados de passo a passo e de um gráfico que prova o resultado.
O projeto tem uma página web, uma API em Node.js e um aplicativo para Windows em Rust, publicado no GitHub. Este
artigo conta o problema, como o sistema foi construído por quatro pessoas, como testamos e o que os testes e as
revisões de design nos ensinaram.

## 1. O problema

Calculadoras de Cálculo costumam dar só o número. Numa apresentação em sala, o número sozinho não convence: a
professora quer ver por que a derivada de x²·sen(x) em x = 1 vale 2,2232, de onde sai a primitiva, e o que quer
dizer "o limite não existe". Nossa meta foi uma ferramenta em que cada cálculo mostra a fórmula, os valores, o
resultado, uma explicação curta e um **gráfico que prova a resposta**, tudo em uma tela só, projetada num telão.

## 2. O que a calculadora faz

Há quatro abas, e em todas a entrada é a mesma: **digitar a função**. Nada de lista de funções prontas.

| Aba | O que a calculadora diz | Como o gráfico prova |
|---|---|---|
| **Funções** | O tipo (constante, afim, quadrática, modular, exponencial, polinomial, racional, logarítmica, trigonométrica, com raiz ou composta), o vértice ou bico e o valor em x. | Curva, ponto com guias até os eixos, vértice, assíntotas. |
| **Limites** | O caso (contínuo, removível, não existe, infinito) e o valor, olhando os dois lados. | O buraco vazio, os valores pela esquerda e pela direita e o L. |
| **Derivadas** | A regra principal, as regras usadas no caminho, f′(x) escrita e f′(x₀). | A reta tangente e o triângulo Δx = 1, Δy = f′(x₀). |
| **Integrais** | A primitiva (conferida derivando de volta) ou "sem primitiva por regra simples", e a área. | Área acima do eixo em azul e abaixo em laranja, cada uma com seu valor. |

A leitura do que se digita aceita a escrita de sala: `2x(x + 1)`, `sen(2x)`, `ln|x|`, `√(x + 1)`, `|x − 2|` e
vírgula decimal. Para apresentar, existe o **modo telão** (tecla F): fica só a barra da função, o visor e o
gráfico, em letras grandes. O resultado do visor vem acompanhado de **chips** grandes ("TIPO Quadrática", "REGRA
Produto", "CASO Removível"), porque a revisão de design mostrou que quem está no fundo da sala lia o número, mas
não a regra.

## 3. Como foi construído

**Front-end.** HTML, CSS e JavaScript puros, sem framework. O gráfico é desenhado à mão em `canvas`, em cerca de
300 linhas, porque precisava funcionar offline e ter cenas didáticas específicas (a secante virando tangente, os
retângulos de Riemann, os pontos laterais correndo até o buraco). Bibliotecas como
[function-plot](https://github.com/mauriciopoppe/function-plot) (baseada em D3) e
[JSXGraph](https://jsxgraph.uni-bayreuth.de/share/tag/calculus) fazem tangente e área, mas trariam dependências e
não as cenas que a disciplina pede. Para ler a função digitada e derivá-la usamos o
[math.js](https://mathjs.org), copiado para dentro do projeto.

**Back-end.** Node.js com Express, com uma rota por módulo e as contas em `src/calculos/`. Ele foi escrito em
paralelo ao front por dois colegas: o toiin fez a base (servidor, validação, funções e limites) e o Andre-Ember fez
derivadas e integrais. Só foi possível trabalhar em paralelo porque o front já tinha escrito um **contrato de API**
(`backend/README.md`) com entradas, saídas e códigos de erro de cada rota.

**A junção.** Na hora de juntar apareceu um problema típico de equipe: a parte do toiin estava num *pull request*
que nunca tinha sido aceito, e o código do Andre-Ember, na branch principal, importava arquivos que só existiam
nesse PR; sozinha, a `main` não rodava. Aceitamos o PR, movemos os arquivos para as pastas certas e ligamos as
rotas. Os 45 testes da época passaram de primeira, porque os dois lados seguiam o mesmo contrato.

**Reserva offline.** O front pergunta `GET /api/saude` e, se a API não responde, faz as contas no navegador com as
mesmas fórmulas. A calculadora nunca para no meio da apresentação.

**Aplicativo para Windows.** O mesmo front foi empacotado com **Rust e Tauri 2**. O instalador (NSIS) tem
**1,5 MB**, usa o WebView2 que já vem no Windows e funciona sem internet. Foi publicado no
[release v1.0.0](https://github.com/eduardomelo-dev/doce-amor/releases/tag/v1.0.0), junto com um MSI. Um detalhe
de segurança: a janela só tem permissão de abrir, no navegador, o endereço do repositório.

![App desktop](img/app-desktop.png)

## 4. Como testamos

Uma calculadora didática que erra é pior do que nenhuma, então os testes foram parte central do trabalho. São
**348 testes** (282 no front e 66 no back):

- **Paridade:** a API e o front dão os mesmos números e os mesmos textos.
- **Casos extremos:** mais de 560 conferências com valores de −1000 a 1000, minúsculos (0,000000001), zero, −0,
  colados na divisão por zero e intervalos invertidos.
- **Independência:** as derivadas são conferidas contra uma derivada numérica de Richardson, e as integrais contra
  Gauss-Legendre, que são contas diferentes das do projeto.
- **A lista do professor:** 83 exercícios clássicos de Cálculo I (limites notáveis, regras de derivação,
  integrais) com o gabarito de cada um, digitados do jeito da lousa.
- **400 funções aleatórias**, combinando átomos e operações, só para ver se algo quebra.

Também criamos um agente, o **auditor de Cálculo**, que age como professor: confere as fórmulas à mão e testa o
sistema. Ele rodou 7.760 verificações no front e 327 casos na API, e o veredito foi: todas as fórmulas estavam
certas, e os problemas eram de exibição e texto.

### O que os testes acharam

| Erro | Por que acontecia | Correção |
|---|---|---|
| A derivada do quociente dava infinito perto de x = −2. | A diferença central usa x₀ ± 0,0001 e o ponto caía exatamente no polo. | O passo encolhe perto do polo. |
| Simpson errava em intervalos longos: ∫cos(x) de 0 a 1000 "conferia" −3,28, quando o certo é 0,83. | 200 fatias fixas pulavam ondas inteiras do cosseno. | O número de fatias cresce com o intervalo. |
| O limite removível com a = 1,25 mostrava "x² − 1,56". | O texto arredondava a² para duas casas, e a conta mostrada ficava falsa. | Os números do texto são escritos por inteiro (1,5625). |
| A calculadora travava com `((x·x)/(x+x))^((x+x)·x)`. | O `simplify` do math.js trava em potências com x na base e no expoente. | Um wrapper só simplifica expressões pequenas e sem x no expoente. |
| 0,000003 aparecia como 0, e o back zerava 9,2·10⁻⁵². | Arredondamento em casas fixas. | Notação científica e 12 algarismos significativos. |
| O gráfico de 1/x² com x → 2 ficava achatado. | O pico perto de x = 0 dominava a escala. | A escala ignora picos no meio da janela (cerca interquartil). |

O mais interessante foi o travamento: ele só apareceu porque os testes incluíam funções aleatórias. Nenhum
exemplo escrito à mão teria encontrado aquela expressão.

## 5. Desenhado para o telão

Fizemos duas revisões com o método Impeccable (uma crítica de design e um detector automático, com dois
avaliadores independentes). A nota da primeira foi 27 de 40 e a da segunda, 29 de 40. As mudanças principais:

- **A tela não pode sumir ao trocar de aba.** Uma animação de cursores 3D remontava a tela toda vez, e por cerca
  de 2 segundos não havia nada para ler. Agora ela só roda na abertura.
- **O gráfico precisa provar o número sozinho**, sem depender de ver a animação: ganhou área com sinal, triângulo
  de inclinação, assíntotas rotuladas, vértice e bico.
- **Tema claro para projeção.** Um tema escuro com rosa neon some no projetor. O corpo ficou claro e o visor,
  escuro, onde a resposta salta à vista. Todos os textos passam no contraste WCAG AA.
- **Tipo e regra como manchete**, em chips grandes, em vez de uma linha pequena.

## 6. O nome e a homenagem

O nome "Doce Amor" vem de um jogo de que a Layza gosta, *Amor Doce*. Ela escolheu o tema e fez o front-end junto
com o Eduardo. É também uma homenagem a ela, a única menina da nossa sala, e por isso a calculadora tem uma
pegada mais feminina: o nome, o símbolo de coração formado pelas barras de uma soma de Riemann e as cores amora,
framboesa e rosa. O tema fica nos detalhes, para não atrapalhar a matemática, mas está ali de propósito.

## 7. Lições

1. **Um contrato escrito antes do código** deixou quatro pessoas trabalharem em paralelo e se juntarem sem conflito.
2. **Teste com independência e com aleatoriedade.** Conferir uma conta com outra conta diferente e jogar funções
   aleatórias achou erros que os exemplos do próprio autor não achavam.
3. **Projete para onde vai ser usado.** Um telão numa sala iluminada pede tema claro, letras grandes e um gráfico
   que explique sozinho.
4. **Olhos de fora ajudam:** o auditor e a revisão de design acharam problemas que ninguém do grupo via mais.

## Como rodar

```bash
cd backend && npm install && npm start          # API em http://localhost:3000
cd frontend && python -m http.server 4173       # abra http://localhost:4173
```

Ou baixe o instalador para Windows no [release v1.0.0](https://github.com/eduardomelo-dev/doce-amor/releases/tag/v1.0.0).
O código está em [github.com/eduardomelo-dev/doce-amor](https://github.com/eduardomelo-dev/doce-amor), sob licença
MIT. A documentação do código está em [`ARQUITETURA.md`](ARQUITETURA.md) e a apresentação, em
[`apresentacao.html`](apresentacao.html).
