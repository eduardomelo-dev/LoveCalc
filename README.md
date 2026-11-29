# LoveCalc

Calculadora didática de **Cálculo Diferencial e Integral**, com tema "Doce Amor". Projeto do 1º período de
Engenharia de Software.

![Calculadora na aba Funções: visor com Q(10) = 36 e gráfico com o vértice da parábola](frontend/docs/preview.png)

## Estrutura

| Pasta | O que é | Situação |
|---|---|---|
| [`frontend/`](frontend/) | A calculadora: HTML, CSS e JavaScript puros, com testes | ✅ pronta |
| [`backend/`](backend/) | API em Node.js + Express que faz as contas (contrato no README da pasta) | ✅ pronta |
| [`docs/`](docs/) | [Documentação do código](docs/ARQUITETURA.md) e [artigo sobre o projeto](docs/artigo.md) | |

O front usa a API quando ela está no ar e, se não estiver, calcula sozinho com as mesmas fórmulas
(`frontend/js/math.js`). O visor mostra de onde veio a conta.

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

A primeira opção de cada aba é **Função livre**: a professora digita a própria f(x) como escreve na lousa
(`x² − 3x + 2`, `2sen(3x)`, `e^(2x)`, `ln|x|`, `√(x + 1)`, `|x − 2|`, vírgula decimal) e a calculadora:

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

Dá para abrir direto numa aba e opção pelo endereço: `http://localhost:4173/#integrais/livre`,
`#derivadas/produto`, `#limites/removivel`.

## Módulos

- **Funções**: constante, afim, quadrática, modular e exponencial, com domínio, imagem, tabela e gráfico.
- **Limites**: removível (0/0), lateral que não existe e no infinito, com tabela de aproximação.
- **Derivadas**: constante, potência, soma, produto, quociente e cadeia, com reta tangente e conferência numérica.
- **Integrais**: cinco regras de primitiva e uma integral definida, com área com sinal no gráfico e conferência por Simpson.

## Autores

- Front-end, contrato da API e integração: `eduardomelo-dev`
- Back-end de funções e limites (estrutura, validação e testes): `toiin`
- Back-end de derivadas e integrais: `Andre-Ember`

## Licença

[MIT](LICENSE). O Three.js incluído em `frontend/vendor/` também é MIT (licença na mesma pasta).
