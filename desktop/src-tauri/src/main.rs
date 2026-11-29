// LoveCalc desktop: uma janela nativa (WebView2 do Windows) com a calculadora do front-end.
// As contas rodam na própria página (math.js e livre.js), então o app funciona sem internet e sem a API.

// no Windows, a versão final não abre um console preto junto com a janela
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        // abre links externos (o botão do GitHub) no navegador padrão, e não dentro do app
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("não foi possível abrir o LoveCalc");
}
