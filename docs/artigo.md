# LoveCalc: uma calculadora de Cálculo feita para ser lida do fundo da sala

*Projeto da disciplina de Cálculo Diferencial e Integral, Engenharia de Software (1º período).*

## O problema

Calculadoras de Cálculo costumam dar o número e pronto. Numa apresentação em sala, o número sozinho não
convence ninguém. A professora quer ver *por que* a derivada de x³ em x = 1 é 3, de onde sai o 439,13 da
integral e o que significa dizer que um limite "não existe". O LoveCalc nasceu com essa meta: cada cálculo
tem que mostrar a fórmula, os valores usados, o resultado, uma explicação curta e um gráfico que prove o
resultado. Tudo numa tela só, projetada num telão.

## O que a calculadora faz

São quatro abas, cada uma com as opções que a disciplina pede:

- **Funções**: constante, afim, quadrática, modular e exponencial. Mostra domínio, imagem, a tabela de x − 2 a x + 2 e o gráfico com o ponto calculado.
- **Limites**: removível (0/0), lateral que não existe (|x|/x em 0) e no infinito. Mostra a tabela de aproximação pela esquerda e pela direita.
- **Derivadas**: constante, potência, soma, produto, quociente e cadeia. Mostra a reta tangente e uma conferência numérica.
- **Integrais**: cinco regras de primitiva e uma integral definida. Mostra a área no gráfico e uma conferência pela regra de Simpson.

Nenhum resultado é texto fixo. Tudo é calculado a partir do que se digita, e cada conta exata vem
acompanhada de uma **conferência numérica independente**: diferença central para a derivada e Simpson para a
integral. Se as duas baterem, o grupo pode afirmar que a fórmula está certa.

## Como foi construído

O nome tem história. "Doce Amor" vem de um jogo de que a Layza gosta, *Amor Doce*. Ela escolheu o tema e fez o
front-end junto com o Eduardo, e a pegada mais feminina da calculadora (coração, cores amora e framboesa) é uma
homenagem a ela, a única menina da sala.

O projeto tem quatro autores e duas metades:

- o **front-end** (HTML, CSS e JavaScript puros, sem dependências), feito pelo Eduardo e pela Layza, veio primeiro, já com um
  **contrato de API** escrito no `backend/README.md`. Esse contrato permitiu que o back fosse desenvolvido em paralelo;
- o **back-end** em Node.js + Express foi dividido: um integrante fez a base (servidor, validação, funções e
  limites) e outro, derivadas e integrais.

Na hora de juntar, apareceu um problema típico de equipe. A parte de funções e limites estava num *pull
request* que nunca tinha sido aceito, e o código de derivadas e integrais, na branch principal, importava
arquivos que só existiam nesse PR. Sozinha, a branch principal não rodava. A solução foi aceitar o PR,
mover os arquivos para as pastas certas e ligar as rotas. Os testes passaram de primeira, porque as duas
partes seguiam o mesmo contrato.

Depois, o front passou a usar a API: ao abrir, pergunta `GET /api/saude`. Se o servidor responde, as contas
vão para ele; se não, o navegador calcula sozinho com as mesmas fórmulas. Um aviso discreto no visor diz de
onde veio a conta. Para o grupo, isso significa que a apresentação nunca trava por causa da rede.

## Testar até quebrar

Uma calculadora didática que erra é pior do que nenhuma. Por isso, além dos testes de cada rota, o projeto
tem uma bateria de casos extremos com mais de 560 conferências:

- valores de −1000 a 1000, minúsculos (0,000000001), zero e "−0";
- pontos colados na divisão por zero (−2,0001 no quociente);
- intervalos invertidos e intervalos enormes nas integrais.

A bateria encontrou dois erros reais, os dois na *conferência*, não no valor exato:

1. **A derivada do quociente perto de x = −2.** A diferença central usa x₀ ± 0,0001. Em x₀ = −2,0001, o ponto
   x₀ + 0,0001 cai exatamente em −2, e a conferência dava infinito. A correção foi encolher o passo perto do
   polo, para um milésimo da distância até ele.
2. **Simpson em intervalos longos.** Com 200 fatias fixas, cos(x) de 0 a 1000 "conferia" −3,28, quando o certo
   é 0,83: cada fatia tinha largura 5 e pulava ondas inteiras do cosseno. Agora o número de fatias cresce com o
   intervalo, com no máximo 0,025 de largura cada.

Também apareceu um erro de texto: o limite removível com a = −3 escrevia "x − −3". Agora sai "x + 3". Todas
as fórmulas foram conferidas de forma independente: cada f′ escrita foi comparada com a derivada numérica
de f, e cada primitiva F foi derivada e comparada com f, em 175 conferências sem nenhuma divergência.

## Desenhado para o telão

Uma revisão de design com a metodologia Impeccable (crítica heurística e detector automático) olhou a
calculadora como a professora a veria, do fundo da sala. As principais conclusões:

- **O resultado sumia a cada troca de aba.** Uma animação de cursores 3D remontava a tela toda vez, e por
  cerca de 2 segundos não havia nada para ler. Agora ela roda só na abertura.
- **O gráfico não provava o número sozinho.** A resposta dependia de ver a cena animada. O gráfico ganhou
  "zonas" fixas que explicam o resultado:
  - **Derivadas**: triângulo de inclinação (anda 1, sobe f′(x₀)) numa janela local, para que "3" pareça 3.
  - **Integrais**: área acima do eixo em azul e abaixo em laranja, cada uma com seu valor; a soma das duas é o resultado.
  - **Limites**: o buraco fica vazio (f(a) não existe), com os valores pela esquerda e pela direita e o L rotulado. No caso que não existe, aparece "−1 ≠ 1".
  - **Funções**: guias do ponto até os eixos, vértice da parábola e assíntota y = 100 da exponencial.
- **Integral indefinida tem resposta em forma de função.** O visor agora mostra "sen(x) + C" em vez de um
  número, e o valor de a até b virou um exemplo numérico.
- **Cores e projeção.** O tema escuro com rosa neon some no projetor, e o rosa tinha sete papéis diferentes.
  A nova versão usa corpo claro com o visor escuro de calculadora, onde a resposta salta à vista. O gráfico
  tem uma cor por papel, com luminâncias diferentes: framboesa para a curva, azul-petróleo para retas e
  assíntotas, azul e laranja para os lados e para as áreas. Todos os textos passam no contraste WCAG AA, e as
  letras cresceram para leitura de longe.

## Por que não usar uma biblioteca de gráficos?

Existem bibliotecas JavaScript boas para isso:

- a [function-plot](https://github.com/mauriciopoppe/function-plot), baseada em D3, desenha funções com pouca configuração e tem suporte a derivadas;
- o [JSXGraph](https://jsxgraph.uni-bayreuth.de/share/tag/calculus) tem exemplos prontos de [secante e tangente](https://jsxgraph.uni-bayreuth.de/share/example/secant-and-tangent), somas de Riemann e regiões sombreadas.

Para este projeto, um canvas próprio de cerca de 300 linhas foi a melhor troca, por três motivos:

- funciona offline no notebook do telão, sem nenhuma dependência;
- tem exatamente as cenas que a disciplina pede;
- fica coberto pelos mesmos testes do resto.

Se o projeto crescer, para funções digitadas livremente ou zoom com o mouse, o JSXGraph é o candidato natural.

## O que fica de lição

1. **Um contrato escrito antes do código** deixou três pessoas trabalharem em paralelo e se juntarem sem conflito.
2. **Conferência numérica independente** pega erros que testes de exemplo não pegam, principalmente nos extremos.
3. **Design para o lugar onde vai ser usado:** um telão numa sala iluminada pede tema claro, letras grandes e
   um gráfico que explique sozinho, mesmo que a pessoa tenha piscado durante a animação.

## Rodar

```bash
cd backend && npm install && npm start          # API em http://localhost:3000
cd frontend && python -m http.server 4173       # abra http://localhost:4173
```

O código está em [github.com/eduardomelo-dev/doce-amor](https://github.com/eduardomelo-dev/doce-amor), sob licença MIT.
