/* guilherme/efeitos · aviso (toast notification)
   Avisos que entram deslizando no canto da tela, se empilham e somem sozinhos; a contagem para enquanto o mouse está em cima.
   Uso: <button data-efeito="aviso" data-texto="Alterações salvas" data-tipo="ok">Salvar</button>   ou pelo JS: Efeitos.avisar("Pedido enviado", { tipo: "ok" })
   Opções: data-texto · data-tipo="ok" (ou "erro"; sem tipo fica neutro) · data-tempo="4500" (ms na tela) · pelo JS, ação opcional: Efeitos.avisar("...", { acao: { rotulo: "Desfazer", aoClicar: () => {} } })
           num elemento que não é botão, como <p data-efeito="aviso" hidden>Cadastro feito</p>, o aviso aparece quando a página abre (data-atraso="0" em ms)
   Ajustes (CSS): --aviso-fundo, --aviso-texto, --aviso-ok, --aviso-erro, --aviso-neutro */
(() => {
  if (!document.getElementById("ef-aviso")) {
    const s = document.createElement("style"); s.id = "ef-aviso";
    s.textContent = `
.ef-avisos { position: fixed; right: 16px; bottom: 16px; z-index: 2147483600; display: flex; flex-direction: column; width: min(360px, calc(100vw - 32px)); pointer-events: none; }
.ef-aviso-linha { box-sizing: border-box; padding-top: 10px; }
:where(.ef-aviso) { display: flex; align-items: center; gap: 12px; padding: 12px 10px 12px 12px; border-radius: 14px; font-family: var(--font); font-size: var(--toast-font-size, 15px); line-height: 1.4;
  background: var(--aviso-fundo, #141c2e); color: var(--aviso-texto, #d6e2f5); border: 1px solid rgb(143 180 234 / .16);
  box-shadow: 0 18px 40px -14px rgb(0 0 0 / .75), inset 0 1px 0 rgb(214 226 245 / .05); }
.ef-aviso { --ef-cor: var(--aviso-neutro, #8fb4ea); position: relative; overflow: hidden; pointer-events: auto; }
.ef-aviso[data-tipo="ok"] { --ef-cor: var(--aviso-ok, #4d8dff); }
.ef-aviso[data-tipo="erro"] { --ef-cor: var(--aviso-erro, #ff6b6b); }
.ef-aviso-icone { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; color: var(--ef-cor); background: color-mix(in srgb, var(--ef-cor) 16%, transparent); }
.ef-aviso-icone svg { width: 16px; height: 16px; }
.ef-aviso-texto { flex: 1; min-width: 0; margin: 0; overflow-wrap: anywhere; }
.ef-aviso-fechar { flex: none; display: grid; place-items: center; width: 44px; height: 44px; margin: -8px 0; padding: 0; border: 0; border-radius: 8px; background: none; color: inherit; opacity: .55; cursor: pointer; }
.ef-aviso-fechar:hover, .ef-aviso-fechar:focus-visible { opacity: 1; background: rgb(214 226 245 / .08); }
.ef-aviso-fechar:focus-visible { outline: 2px solid var(--ef-cor); outline-offset: -2px; }
.ef-aviso-acao { flex: none; background: none; border: 0; padding: 6px 4px; min-height: 44px; font: inherit; font-weight: 700; color: var(--ef-cor); text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
.ef-aviso-acao:focus-visible { outline: 2px solid var(--ef-cor); }
.ef-aviso-tempo { position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: var(--ef-cor); opacity: .75; transform-origin: 0 50%; }
.ef-aviso { flex-wrap: wrap; align-items: flex-start; } .ef-aviso-fechar { order: 3; } .ef-aviso-acao { order: 4; flex: 1 1 100%; text-align: right; }
@media (max-width: 480px) { .ef-avisos { left: 12px; right: 12px; bottom: 12px; width: auto; }
/* No celular o aviso cobre campos: sem o ícone e, se couber, com a ação ao lado do texto. */
.ef-aviso { align-items: center; gap: 0 8px; padding: 2px 4px 2px 12px; } .ef-aviso-texto { flex: 1 1 130px; } .ef-aviso-icone { display: none; }
.ef-aviso-fechar { margin: 0; } .ef-aviso-acao { order: 2; flex: 0 1 auto; margin-left: auto; } }`;
    document.head.append(s);
  }
  const semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICONES = { ok: svg('<path d="M5.5 12.5l4.2 4.2L18.5 8"/>'), erro: svg('<path d="M12 7v6.5M12 17.2v.1"/>'), neutro: svg('<path d="M12 10.8v6.2M12 7v.1"/>') };
  const FECHAR = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const MAXIMO = 4;
  const ativos = new Set();
  let caixa = null;

  // a caixa existe desde o começo para o leitor de tela anunciar cada aviso que entra nela
  const pegarCaixa = () => {
    if (caixa && caixa.isConnected) return caixa;
    caixa = document.createElement("div"); caixa.className = "ef-avisos";
    caixa.setAttribute("aria-live", "polite"); caixa.setAttribute("aria-relevant", "additions");
    caixa.setAttribute("role", "region"); caixa.setAttribute("aria-label", "Avisos");
    document.body.append(caixa);
    return caixa;
  };

  const sair = (item) => {
    if (item.saindo) return;
    item.saindo = true; ativos.delete(item); item.relogio.pause();
    const { linha, aviso } = item, tirar = () => linha.remove();
    if (semMovimento) return void aviso.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: "forwards" }).finished.then(tirar, tirar);
    aviso.animate([{ transform: "none", opacity: 1 }, { transform: "translateX(calc(100% + 28px))", opacity: 0 }], { duration: 260, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" })
      .finished.then(() => linha.animate([{ height: linha.offsetHeight + "px", paddingTop: "10px" }, { height: "0px", paddingTop: "0px" }], { duration: 240, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }).finished)
      .then(tirar, tirar);
  };

  function avisar(texto, opcoes = {}) {
    if (!document.body) { document.addEventListener("DOMContentLoaded", () => avisar(texto, opcoes)); return; }
    const tipo = opcoes.tipo === "ok" || opcoes.tipo === "erro" ? opcoes.tipo : "neutro";
    const tempo = Math.max(1500, +opcoes.tempo || 4500);
    const acao = opcoes.acao && typeof opcoes.acao.rotulo === "string" && opcoes.acao.rotulo ? opcoes.acao : null;
    const linha = document.createElement("div"); linha.className = "ef-aviso-linha";
    const aviso = document.createElement("div"); aviso.className = "ef-aviso"; aviso.dataset.tipo = tipo;
    if (tipo === "erro") aviso.setAttribute("role", "alert");
    aviso.innerHTML = `<span class="ef-aviso-icone" aria-hidden="true">${ICONES[tipo]}</span><p class="ef-aviso-texto"></p>`
      + `<button type="button" class="ef-aviso-fechar" aria-label="Fechar aviso">${FECHAR}</button><span class="ef-aviso-tempo" aria-hidden="true"></span>`;
    aviso.querySelector(".ef-aviso-texto").textContent = String(texto);
    if (acao) {
      const botao = document.createElement("button");
      botao.type = "button"; botao.className = "ef-aviso-acao"; botao.textContent = acao.rotulo;
      // IMP-038: ação DEPOIS do fechar no DOM (= ordem visual de leitura); o CSS a desce p/ a 2ª linha.
      aviso.appendChild(botao);
    }
    linha.append(aviso);
    pegarCaixa().append(linha);

    if (semMovimento) aviso.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    else {
      // a linha abre espaço (empurrando os outros para cima) enquanto o aviso entra pela direita
      linha.animate([{ height: "0px", paddingTop: "0px" }, { height: linha.offsetHeight + "px", paddingTop: "10px" }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
      aviso.animate([{ transform: "translateX(calc(100% + 28px))", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 460, easing: "cubic-bezier(.2,.9,.25,1)" });
    }
    // a barrinha embaixo é o próprio relógio: quando ela acaba, o aviso sai
    const relogio = aviso.querySelector(".ef-aviso-tempo").animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], { duration: tempo, easing: "linear", fill: "forwards" });
    const item = { linha, aviso, relogio, saindo: false, mouse: false, foco: false };
    item.atualizar = () => {
      if (item.saindo || relogio.playState === "finished") return;
      item.mouse || item.foco || document.hidden ? relogio.pause() : relogio.play();
    };
    relogio.finished.then(() => sair(item), () => {});
    aviso.addEventListener("pointerenter", () => { item.mouse = true; item.atualizar(); });
    aviso.addEventListener("pointerleave", () => { item.mouse = false; item.atualizar(); });
    aviso.addEventListener("focusin", () => { item.foco = true; item.atualizar(); });
    aviso.addEventListener("focusout", (e) => { if (!aviso.contains(e.relatedTarget)) { item.foco = false; item.atualizar(); } });
    aviso.querySelector(".ef-aviso-fechar").addEventListener("click", () => sair(item));
    aviso.querySelector(".ef-aviso-acao")?.addEventListener("click", () => { acao?.aoClicar?.(); sair(item); });
    ativos.add(item);
    // no máximo quatro na tela: o mais antigo dá lugar
    if (ativos.size > MAXIMO) sair(ativos.values().next().value);
    return { fechar: () => sair(item) };
  }
  document.addEventListener("visibilitychange", () => ativos.forEach((i) => i.atualizar()));

  function iniciar(el) {
    if (el.dataset.efAviso) return; el.dataset.efAviso = "1";
    const opcoes = () => ({ tipo: el.dataset.tipo, tempo: el.dataset.tempo });
    if (el.matches('button, a, input, [role="button"]')) el.addEventListener("click", () => avisar(el.dataset.texto || "Feito", opcoes()));
    else setTimeout(() => avisar(el.dataset.texto || el.textContent.trim() || "Feito", opcoes()), Math.max(0, +el.dataset.atraso || 0));
  }
  const tudo = () => { pegarCaixa(); document.querySelectorAll('[data-efeito~="aviso"]').forEach(iniciar); };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", tudo) : tudo();
  (window.Efeitos ||= {}).aviso = iniciar;
  window.Efeitos.avisar = avisar;
})();
