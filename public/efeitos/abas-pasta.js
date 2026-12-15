/* guilherme/efeitos · abas de pasta trapezoidais (folder tabs / trapezoid tabs)
   Abas com laterais inclinadas como as de uma pasta de arquivo: a ativa fica preenchida e sobe sobre as outras, que ficam só no contorno. Dá para escolher cantos retos ou arredondados e ligar cada aba a um painel.
   Uso: <div data-efeito="abas-pasta"><button aria-controls="p1" aria-selected="true">Pedidos</button><button aria-controls="p2">Estoque</button></div><div id="p1">...</div><div id="p2">...</div>
   Opções: data-cantos="retos" (ou "arredondados") · sem aria-controls as abas funcionam sozinhas, só como visual · a aba que começa ativa é a com aria-selected="true" ou data-ativo
   Ajustes (CSS): --abas-tinta (cor da aba ativa e do contorno), --abas-papel (cor das abas inativas), --abas-texto (texto da ativa), --abas-inclinacao (padrão 15deg), --abas-altura (padrão 46px), --abas-fonte (padrão 15px)
   Evento: "aba" no elemento, com event.detail.indice */
(() => {
  if (!document.getElementById("ef-abas-pasta")) {
    const s = document.createElement("style"); s.id = "ef-abas-pasta";
    s.textContent = `
:where([data-efeito~="abas-pasta"]) { --ef-tinta: var(--abas-tinta, #0b0b0c); --ef-papel: var(--abas-papel, #fff); display: flex; align-items: flex-end; box-sizing: border-box; padding: 0 12px; border-bottom: 2px solid var(--ef-tinta); font-family: inherit; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; }
:where([data-efeito~="abas-pasta"])::-webkit-scrollbar { display: none; }
[data-efeito~="abas-pasta"] > .ef-pasta-aba { position: relative; flex: none; z-index: 1; min-height: var(--abas-altura, 46px); padding: 0 34px; margin: 0 0 -2px -9px; border: 0; background: none; font: inherit; font-size: var(--abas-fonte, 15px); font-weight: 600; letter-spacing: -.005em; color: var(--ef-tinta); cursor: pointer; white-space: nowrap; -webkit-tap-highlight-color: transparent; }
[data-efeito~="abas-pasta"] > .ef-pasta-aba:first-child { margin-left: 0; }
[data-efeito~="abas-pasta"] > .ef-pasta-aba::before { content: ""; position: absolute; inset: 0; z-index: -1; box-sizing: border-box; background: var(--ef-papel); border: 2px solid var(--ef-tinta); border-bottom: 0;
  border-radius: 3px 3px 0 0; transform-origin: 50% 100%; transform: perspective(60px) rotateX(var(--abas-inclinacao, 15deg)) scaleY(.88);
  transition: transform .38s cubic-bezier(.3,1.5,.5,1), background-color .25s; }
[data-efeito~="abas-pasta"][data-cantos="arredondados"] > .ef-pasta-aba::before { border-radius: 14px 14px 0 0; }
[data-efeito~="abas-pasta"] > .ef-pasta-aba:hover:not(.ef-ativa)::before { transform: perspective(60px) rotateX(var(--abas-inclinacao, 15deg)) scaleY(.95); }
[data-efeito~="abas-pasta"] > .ef-pasta-aba.ef-ativa { z-index: 3; color: var(--abas-texto, #fff); }
[data-efeito~="abas-pasta"] > .ef-pasta-aba.ef-ativa::before { background: var(--ef-tinta); transform: perspective(60px) rotateX(var(--abas-inclinacao, 15deg)) scaleY(1); }
[data-efeito~="abas-pasta"] > .ef-pasta-aba:focus-visible { outline: 0; }
[data-efeito~="abas-pasta"] > .ef-pasta-aba:focus-visible::after { content: ""; position: absolute; left: 14px; right: 14px; bottom: 7px; height: 2px; border-radius: 2px; background: currentColor; }
[data-efeito~="abas-pasta"] > .ef-pasta-aba:disabled { opacity: .4; cursor: not-allowed; }
.ef-pasta-painel[hidden] { display: none; }
.ef-pasta-painel { animation: ef-pasta-entra .35s cubic-bezier(.2,.7,.2,1); }
@keyframes ef-pasta-entra { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@media (max-width: 480px) { [data-efeito~="abas-pasta"] > .ef-pasta-aba { padding: 0 24px; } }
@media (prefers-reduced-motion: reduce) { [data-efeito~="abas-pasta"] > .ef-pasta-aba::before { transition: background-color .2s; } .ef-pasta-painel { animation: none; } }`;
    document.head.append(s);
  }
  function iniciar(el) {
    if (el.dataset.efAbaspasta) return;
    el.dataset.efAbaspasta = "1";
    const abas = [...el.children].filter((x) => x.matches("button, a"));
    if (!abas.length) return;
    el.setAttribute("role", "tablist");
    const painel = (a) => { const id = a.getAttribute("aria-controls"); return id ? document.getElementById(id) : null; };
    let atual = Math.max(0, abas.findIndex((x) => x.getAttribute("aria-selected") === "true" || x.hasAttribute("data-ativo")));
    abas.forEach((a, i) => {
      a.classList.add("ef-pasta-aba"); a.setAttribute("role", "tab"); if (a.tagName === "BUTTON") a.type = "button";
      const p = painel(a); if (p) { p.setAttribute("role", "tabpanel"); p.classList.add("ef-pasta-painel"); if (!p.hasAttribute("aria-labelledby") && a.id) p.setAttribute("aria-labelledby", a.id); }
    });
    const marcar = (i, avisar) => {
      atual = i;
      abas.forEach((a, k) => {
        const on = k === i, p = painel(a);
        a.classList.toggle("ef-ativa", on); a.setAttribute("aria-selected", String(on)); a.tabIndex = on ? 0 : -1;
        if (p) p.hidden = !on;
      });
      if (avisar && el.scrollWidth > el.clientWidth) el.scrollTo({ left: abas[i].offsetLeft - (el.clientWidth - abas[i].offsetWidth) / 2, behavior: "smooth" });
      if (avisar) el.dispatchEvent(new CustomEvent("aba", { bubbles: true, detail: { indice: i } }));
    };
    abas.forEach((a, i) => a.addEventListener("click", (e) => { if (a.getAttribute("href") === "#") e.preventDefault(); if (i !== atual) marcar(i, true); }));
    el.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (e.key === "Home" || e.key === "End") { const i = e.key === "Home" ? 0 : abas.length - 1; marcar(i, true); abas[i].focus(); e.preventDefault(); }
      else if (d) { const i = (atual + d + abas.length) % abas.length; marcar(i, true); abas[i].focus(); e.preventDefault(); }
    });
    marcar(atual, false);
  }
  const tudo = () => document.querySelectorAll('[data-efeito~="abas-pasta"]').forEach(iniciar);
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", tudo) : tudo();
  (window.Efeitos ||= {})["abas-pasta"] = iniciar;
})();
