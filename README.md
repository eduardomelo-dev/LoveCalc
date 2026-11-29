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
cd frontend && npm test      # 20 testes: contas, gráfico e cursores
cd backend && npm test       # 66 testes: rotas, erros, paridade com o front e casos extremos
```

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
