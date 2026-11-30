# Doce Amor.calc

Calculadora didática de **Cálculo Diferencial e Integral**, com tema "Doce Amor". Projeto do 1º período de
Engenharia de Software.

![Calculadora na aba Funções: visor com Q(10) = 36 e gráfico com o vértice da parábola](frontend/docs/preview.png)

## Estrutura

| Pasta | O que é | Situação |
|---|---|---|
| [`frontend/`](frontend/) | A calculadora: HTML, CSS e JavaScript puros, com testes | ✅ pronta |
| [`backend/`](backend/) | API em Node.js + Express que faz as contas (contrato no README da pasta) | ✅ pronta |
| [`desktop/`](desktop/) | Aplicativo desktop em Rust (Tauri) com instalador para Windows | ✅ pronto |
| [`docs/`](docs/) | [Documentação do código](docs/ARQUITETURA.md), [artigo em PDF](docs/artigo.pdf) ([texto](docs/artigo.md)) e [apresentação animada em HTML](docs/apresentacao.html) (setas navegam, F tela cheia, R repete a animação) | |

O front usa a API quando ela está no ar e, se não estiver, calcula sozinho com as mesmas fórmulas
(`frontend/js/math.js`). O visor mostra de onde veio a conta.

## Baixar o aplicativo (Windows)

Para usar sem instalar nada de programação, baixe o instalador na página de
[**Releases**](https://github.com/eduardomelo-dev/doce-amor/releases/latest) (`LoveCalc_…_x64-setup.exe`).
É um app desktop em **Rust + Tauri**, que funciona sem internet. Detalhes e como compilar em [`desktop/`](desktop/).

## Rodar

```bash
cd backend
npm install
npm start                    # API em http://localhost:3000/api/saude
```

Em outro terminal:

```bash
cd frontend
python -m http.server 4173   # depois abra http://localhost:4173
```

## Testes

```bash
cd frontend && npm install && npm test   # 277 testes: contas, gráfico, função livre e a lista de exercícios do professor
cd backend && npm test       # 66 testes: rotas, erros, paridade com o front e casos extremos
```

## Função livre

Não há funções prontas para escolher: em cada aba a professora **digita a própria f(x)** como escreve na lousa
(`x² − 3x + 2`, `−0,04(x − 50)² + 100`, `2sen(3x)`, `e^(2x)`, `ln|x|`, `√(x + 1)`, `|x − 2|`, vírgula decimal).
O visor mostra em destaque o **tipo** identificado e a resposta, e o painel "Tipos de função" acende o tipo
(constante, afim, quadrática, modular, exponencial, polinomial, racional, logarítmica, trigonométrica, com raiz;
um clique num tipo preenche um exemplo dele). A calculadora:

- **identifica o tipo** (afim, quadrática com vértice, polinomial, exponencial, logarítmica, trigonométrica,
  racional, irracional, modular ou composta);
- na derivada, **diz qual regra se aplica** (produto, quociente, cadeia, potência…), lista as regras usadas e
  escreve f′(x);
- na integral, **procura a primitiva** pelas regras (potência, soma, exponencial, trigonométricas, 1/x, ln,
  substituição linear) e só aceita se derivar de volta em f; sem primitiva elementar (ex.: e^(−x²)), calcula a
  área por Simpson adaptativo;
- no limite, **classifica o caso** (contínua, removível, não existe, infinito) olhando os dois lados.

A leitura e a derivada usam o [math.js](https://mathjs.org) 15.2.0, copiado em `frontend/vendor/mathjs/` para
funcionar sem internet. As contas da função livre ficam no navegador.

**Modo telão:** a tecla **F** (ou o botão "Telão" no topo) deixa só a barra da função, o visor e o gráfico, bem
grandes, para a turma ler de longe. **Esc** sai. Abre direto no telão com `?telao` no endereço, por exemplo
`http://localhost:4173/?telao#derivadas`, e a escolha fica lembrada.

Dá para abrir direto numa aba pelo endereço: `http://localhost:4173/#integrais`, `#derivadas`, `#limites`.
As funções prontas antigas (`math.js`) continuam no código e na API como reserva, caso o math.js não carregue.

## Módulos

- **Funções**: constante, afim, quadrática, modular e exponencial, com domínio, imagem, tabela e gráfico.
- **Limites**: removível (0/0), lateral que não existe e no infinito, com tabela de aproximação.
- **Derivadas**: constante, potência, soma, produto, quociente e cadeia, com reta tangente e conferência numérica.
- **Integrais**: cinco regras de primitiva e uma integral definida, com área com sinal no gráfico e conferência por Simpson.

## Por que "Doce Amor"

O nome e o jeito da calculadora vieram de um jogo que a **Layza** gosta: *Amor Doce*, uma visual novel. A Layza
participou da escolha do tema e fez o front-end junto com o Eduardo.

É também uma homenagem a ela, a única menina da nossa sala. Por isso a calculadora tem uma pegada mais
feminina: o nome, o símbolo de coração formado pelas barras de uma soma de Riemann e as cores amora, framboesa
e rosa. O tema fica nos detalhes, para não atrapalhar a matemática, mas está ali de propósito.

## Autores

- Front-end, contrato da API e integração: `eduardomelo-dev`
- Front-end e escolha do tema e do nome: Layza (`layzathalya10-spec`)
- Back-end de funções e limites (estrutura, validação e testes): `toiin`
- Back-end de derivadas e integrais: `Andre-Ember`

## Licença

[MIT](LICENSE). O Three.js incluído em `frontend/vendor/` também é MIT (licença na mesma pasta).
