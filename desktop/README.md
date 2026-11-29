# LoveCalc — aplicativo desktop (Rust + Tauri)

A mesma calculadora do `frontend/`, numa janela própria do Windows, com instalador. É feita com
[Tauri 2](https://tauri.app): o programa é em **Rust** e a tela usa o WebView2, que já vem no Windows 10 e 11.
Por isso o instalador fica com poucos MB.

O app funciona **sem internet e sem a API**: a função livre (math.js) e as contas rodam dentro da própria janela.

## Instalar

Baixe o instalador na página de [Releases](https://github.com/eduardomelo-dev/doce-amor/releases):

- `LoveCalc_x.y.z_x64-setup.exe`: instalador comum (NSIS), instala só para o seu usuário e não pede administrador;
- `LoveCalc_x.y.z_x64_pt-BR.msi`: instalador MSI, útil para laboratório de informática.

Como o instalador não é assinado digitalmente, o Windows pode mostrar "O Windows protegeu o computador". Nesse
caso, clique em **Mais informações → Executar assim mesmo**.

## Compilar

É preciso ter o Rust (stable, MSVC) e o Node.js.

```bash
cd desktop
npm install
npm run dev     # abre o app em modo de desenvolvimento
npm run build   # gera os instaladores em src-tauri/target/release/bundle/{nsis,msi}/
```

O `npm run build` primeiro roda `copiar-front.mjs`, que copia do `frontend/` só o que a calculadora usa
(`index.html`, `styles.css`, `js/`, `assets/`, `vendor/`) para `desktop/dist/`, e depois embute isso no
executável. Os testes e o `node_modules` ficam de fora.

## Estrutura

| Arquivo | Papel |
|---|---|
| `src-tauri/src/main.rs` | Abre a janela e registra o plugin `opener`, para que o botão do GitHub abra o navegador padrão. |
| `src-tauri/tauri.conf.json` | Nome, versão, janela (1366×800, mínimo 900×600) e instaladores (NSIS em pt-BR por usuário, MSI). |
| `src-tauri/capabilities/default.json` | Permissões da janela: só pode abrir o endereço do repositório. |
| `src-tauri/Cargo.toml` | Versões fixas do Tauri; o perfil de release é otimizado para tamanho. |
| `src-tauri/icons/` | Ícones gerados do símbolo do LoveCalc (`npm run icones`). |

## Nova versão

1. Aumente `version` em `src-tauri/tauri.conf.json` e em `src-tauri/Cargo.toml`.
2. `npm run build`.
3. Publique: `gh release create vX.Y.Z <instaladores> --title "LoveCalc X.Y.Z" --notes "..."`.
