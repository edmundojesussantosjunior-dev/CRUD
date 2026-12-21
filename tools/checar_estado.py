#!/usr/bin/env python3
"""Checa a coerência de STATE.md, PLAN.md e IMPROVEMENT_LEDGER.md.

Uso (na raiz do projeto):
    python tools/checar_estado.py            # checa (ou: py ... / python3 ...)
    python tools/checar_estado.py --resumo   # contexto do projeto em poucas linhas

--resumo: rode ANTES de ler qualquer outra coisa. Dá sessão, estado, próxima ação, findings
abertos e perguntas pendentes sem precisar ler o Ledger inteiro.

Checagem: rode no fim da retomada e em todo checkpoint. Cada linha ERRO diz o que corrigir.
Corrija e rode de novo até sair "OK". Quando sai OK, uma cópia dos três arquivos é guardada em
.checkpoint/ e serve de referência para detectar histórico apagado na próxima checagem
(sem .checkpoint/, a referência é o último commit do git, se houver).
Só usa a biblioteca padrão (Python 3.8+).
Saída: código 0 = OK, 1 = há erros, 2 = arquivo essencial ausente.
"""
import os
import re
import shutil
import subprocess
import sys

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
RESUMO = "--resumo" in sys.argv
RAIZ = ARGS[0] if ARGS else "."
SNAP = os.path.join(RAIZ, ".checkpoint")
ARQUIVOS = ["STATE.md", "PLAN.md", "IMPROVEMENT_LEDGER.md"]
ESTADOS_STATE = {"NÃO_INICIADO", "PLANEJANDO", "EXECUTANDO", "VERIFICANDO",
                 "AGUARDANDO_USUÁRIO", "BLOQUEADO", "PAUSADO", "CONCLUÍDO"}
SECOES_STATE = ["Objetivo", "Onde parei", "Próxima ação", "Em andamento (pode estar incompleto)",
                "Aguardando o usuário", "Bloqueios e riscos ativos", "Não confiar sem checar",
                "Arquivos do projeto"]
STATUS = ["IDENTIFIED", "APPROVED", "IN_PROGRESS", "REVIEW_PENDING", "VERIFIED",
          "REOPENED", "REJECTED", "DEFERRED"]
VAZIO = {"", "—", "-", "nada", "nada.", "n/a"}

erros = []
avisos = []
perguntas_abertas = []   # do Ledger, para o --resumo
atribuicoes_abertas = []


def erro(arquivo, msg):
    erros.append(f"ERRO [{arquivo}] {msg}")


def aviso(arquivo, msg):
    avisos.append(f"AVISO [{arquivo}] {msg}")


def ler(nome):
    caminho = os.path.join(RAIZ, nome)
    if not os.path.exists(caminho):
        return None
    with open(caminho, encoding="utf-8-sig") as f:
        texto = f.read()
    if re.search(r"Ã[£§©¡³ªµº]", texto):
        erro(nome, "há acentos corrompidos (ex.: 'Ã£'). O arquivo foi lido ou gravado com a codificação errada; "
                   "regrave em UTF-8.")
    return texto


def campo(texto, nome):
    m = re.search(r"^- \*\*" + re.escape(nome) + r":\*\*\s*(.*)$", texto, re.M)
    return m.group(1).strip() if m else None


def secoes(texto, nivel):
    """Divide o texto em {título: corpo} pelos cabeçalhos do nível dado (2 = '## ')."""
    marca = "#" * nivel + " "
    partes, atual, corpo = {}, None, []
    for linha in texto.splitlines():
        if linha.startswith(marca) and not linha.startswith(marca + "#"):
            if atual is not None:
                partes[atual] = "\n".join(corpo)
            atual, corpo = linha[len(marca):].strip(), []
        elif atual is not None:
            corpo.append(linha)
    if atual is not None:
        partes[atual] = "\n".join(corpo)
    return partes


def linhas_tabela(corpo):
    """Linhas de dados de tabelas markdown (sem cabeçalho, separador e placeholders)."""
    out = []
    for linha in corpo.splitlines():
        s = linha.strip()
        if not s.startswith("|") or re.match(r"^\|[\s\-:|]+\|$", s):
            continue
        cels = [c.strip() for c in s.strip("|").split("|")]
        # Placeholder do template: uma célula inteira como "<data>". Código como `Pick<X>` não conta.
        if any(re.fullmatch(r"<[^<>]+>", c) for c in cels):
            continue
        out.append(cels)
    return out


def sem_comentarios(texto):
    return re.sub(r"<!--.*?-->", "", texto, flags=re.S)


# ----------------------------------------------------------------- STATE.md
state = ler("STATE.md")
if state is None:
    print("STATE.md não existe. Se o projeto está começando, crie-o a partir de templates/state.md.")
    sys.exit(2)
state = sem_comentarios(state)
sessao = (campo(state, "Sessão") or "").split()[0] if campo(state, "Sessão") else ""
modo = (campo(state, "Modo") or "").upper()
ESTADOS_ATRIBUICAO = {"ATRIBUÍDA", "ENTREGUE", "DEVOLVIDA", "CONCLUÍDA", "VERIFICADA", "PARCIAL",
                      "ABORTADA", "SUBSTITUÍDA", "ÓRFÃ"}
estado = campo(state, "Estado") or ""

if not re.fullmatch(r"S\d{2,}", sessao):
    erro("STATE.md", f"campo 'Sessão' deve ser S<NN> (ex.: S02); está '{sessao}'. "
                     "Numa retomada, use o número seguinte ao da sessão anterior.")
if estado not in ESTADOS_STATE:
    erro("STATE.md", f"campo 'Estado' deve ter UM valor de {sorted(ESTADOS_STATE)}; está '{estado}'. "
                     "Nuances vão em 'Onde parei'.")
if not campo(state, "Atualizado em"):
    erro("STATE.md", "falta o campo 'Atualizado em' com a data real.")

sec_state = secoes(state, 2)
for s in SECOES_STATE:
    if s not in sec_state:
        erro("STATE.md", f"falta a seção '## {s}' do template.")
extras = [s for s in sec_state if s not in SECOES_STATE]
if extras:
    erro("STATE.md", f"seções fora do template: {extras}. Reescreva o arquivo inteiro com as seções do "
                     "template; não acrescente seções como 'Checkpoint S02'.")
proxima = sec_state.get("Próxima ação", "").strip()
if proxima.lower() in VAZIO:
    erro("STATE.md", "'Próxima ação' está vazia. Escreva o primeiro passo concreto depois deste checkpoint.")
aguardando = sec_state.get("Aguardando o usuário", "")
em_andamento = linhas_tabela(sec_state.get("Em andamento (pode estar incompleto)", ""))

# ----------------------------------------------------------------- PLAN.md
plan = ler("PLAN.md")
if plan is None:
    erro("PLAN.md", "não existe. Crie-o a partir de templates/plan.md.")
elif sessao:
    diario = plan.split("Diário de sessões", 1)[-1]
    entradas = re.findall(r"^### .*?\b(S\d{2,})\b", diario, re.M)
    if sessao not in entradas:
        erro("PLAN.md", f"o Diário não tem entrada da sessão atual {sessao}. Acrescente '### <data> — {sessao}' "
                        "com Feito / Verificado / Decidido / Ficou para a próxima.")
    num = lambda s: int(s[1:])
    if entradas and re.fullmatch(r"S\d{2,}", sessao) and max(map(num, entradas)) > num(sessao):
        erro("STATE.md", f"campo 'Sessão' é {sessao}, mas o Diário já tem a sessão S{max(map(num, entradas)):02d}. "
                         "Atualize 'Sessão' para a sessão atual.")

# ----------------------------------------------------------------- IMPROVEMENT_LEDGER.md
ledger = ler("IMPROVEMENT_LEDGER.md")
if ledger is None:
    if "MULTIAGENTE" in modo:
        erro("IMPROVEMENT_LEDGER.md", "STATE.md diz Modo: MULTIAGENTE, mas o Ledger não existe.")
else:
    ledger = sem_comentarios(ledger)
    sec2 = secoes(ledger, 2)

    # --- findings (blocos ####)
    findings = {}
    for titulo, corpo in secoes(ledger, 4).items():
        m = re.match(r"(IMP-\d+)", titulo)
        if not m:
            continue
        fid = m.group(1)
        st = (campo(corpo, "Status") or "").split()[0] if campo(corpo, "Status") else ""
        destinos = []
        for cels in linhas_tabela(corpo):
            if len(cels) >= 2 and "→" in cels[1]:
                destino = cels[1].split("→")[-1].strip().split()[0] if cels[1].split("→")[-1].strip() else ""
                if destino in STATUS:
                    destinos.append(destino)
        executor = campo(corpo, "Executor") or ""
        revisor = campo(corpo, "Revisor") or ""
        findings[fid] = {"status": st, "ultimo": destinos[-1] if destinos else None,
                         "executor": executor, "revisor": revisor}
        if st not in STATUS:
            erro("IMPROVEMENT_LEDGER.md", f"{fid}: campo Status inválido '{st}'.")
        elif destinos and destinos[-1] != st:
            erro("IMPROVEMENT_LEDGER.md", f"{fid}: campo Status é {st}, mas a última linha do Histórico leva a "
                                          f"{destinos[-1]}. Atualize o campo Status ou acrescente a linha de "
                                          "Histórico que falta.")

    # --- Resumo
    resumo = sec2.get("Resumo (reescrito a cada checkpoint)") or next(
        (c for t, c in sec2.items() if t.startswith("Resumo")), None)
    if resumo is None:
        erro("IMPROVEMENT_LEDGER.md", "falta o bloco '## Resumo' no topo.")
    else:
        vistos, no_resumo = {}, {}
        for cels in linhas_tabela(resumo):
            if len(cels) >= 2 and cels[0] in STATUS:
                if cels[0] in vistos:
                    erro("IMPROVEMENT_LEDGER.md", f"Resumo tem mais de uma linha para {cels[0]}. Use uma linha "
                                                  "por status e mova o ID para a linha do status novo.")
                vistos[cels[0]] = True
                for fid in re.findall(r"IMP-\d+", cels[1]):
                    if fid in no_resumo:
                        erro("IMPROVEMENT_LEDGER.md", f"Resumo lista {fid} em dois status "
                                                      f"({no_resumo[fid]} e {cels[0]}).")
                    no_resumo[fid] = cels[0]
        for fid, f in findings.items():
            if fid not in no_resumo:
                erro("IMPROVEMENT_LEDGER.md", f"Resumo não lista {fid} (Status {f['status']}).")
            elif no_resumo[fid] != f["status"]:
                erro("IMPROVEMENT_LEDGER.md", f"Resumo põe {fid} em {no_resumo[fid]}, mas o bloco diz "
                                              f"{f['status']}.")
        ativa = campo(resumo, "Execução ativa") or ""
        livre = re.search(r"IMP-(\d+)", campo(resumo, "Próximo ID de finding livre") or "")
        if findings and livre and int(livre.group(1)) <= max(int(k[4:]) for k in findings):
            erro("IMPROVEMENT_LEDGER.md", "'Próximo ID de finding livre' não é maior que o último ID usado.")

        # --- execução ativa
        run_id = re.search(r"RUN-[\w-]+", ativa)
        run = sec2.get(run_id.group(0)) if run_id else None
        if run_id and run is None:
            erro("IMPROVEMENT_LEDGER.md", f"o Resumo aponta {run_id.group(0)}, mas não há seção '## {run_id.group(0)}'.")
        if run is not None and sessao:
            linhas_sessoes = re.findall(r"^- \*\*Sessões que trabalharam nesta execução:\*\*.*$", run, re.M)
            if len(linhas_sessoes) != 1:
                erro("IMPROVEMENT_LEDGER.md", f"'Sessões que trabalharam' aparece {len(linhas_sessoes)} vezes na "
                                              "execução; deve ser uma linha só.")
            if not any(re.search(r"\b" + sessao + r"\b", l) for l in linhas_sessoes):
                erro("IMPROVEMENT_LEDGER.md", f"a sessão atual {sessao} não está em 'Sessões que trabalharam'.")
            sec3 = secoes(run, 3)
            mec = next((c for t, c in sec3.items() if t.startswith("Mecanismos")), "")
            if not any(c and c[0] == sessao for c in linhas_tabela(mec)):
                erro("IMPROVEMENT_LEDGER.md", f"falta a linha da sessão {sessao} em 'Mecanismos de delegação "
                                              "verificados' (refaça a verificação nesta sessão).")
            # atribuições órfãs
            atr = next((c for t, c in sec3.items() if t.startswith("Atribuições")), "")
            for cels in linhas_tabela(atr):
                if len(cels) >= 7 and cels[6].strip():
                    est = cels[6].split()[0].upper().strip("*`")
                    if est not in ESTADOS_ATRIBUICAO and est != "ESTADO" and not est.startswith("<"):
                        erro("IMPROVEMENT_LEDGER.md", f"atribuição '{cels[0]}' tem Estado '{est}', que não é um de "
                                                      f"{sorted(ESTADOS_ATRIBUICAO)}.")
                if len(cels) >= 7 and "ATRIBUÍDA" in cels[6].upper() and "ÓRF" not in cels[6].upper():
                    atribuicoes_abertas.append(f"{cels[0]} ({cels[3]}, {cels[4]})")
                if len(cels) >= 7 and "ATRIBUÍDA" in cels[6].upper() and "ÓRF" not in cels[6].upper() \
                        and cels[4] != sessao:
                    erro("IMPROVEMENT_LEDGER.md", f"atribuição '{cels[0]}' ({cels[3]}, sessão {cels[4]}) está "
                                                  "ATRIBUÍDA, mas é de outra sessão: marque o Estado como ÓRFÃ e "
                                                  "ponha a reatribuição na Próxima ação do STATE.md.")
            # perguntas sem resposta
            perg = next((c for t, c in sec3.items() if t.startswith("Perguntas")), "")
            for cels in linhas_tabela(perg):
                if len(cels) >= 5 and cels[4].lower() in VAZIO and cels[3].lower() not in VAZIO:
                    perguntas_abertas.append(f"{cels[0]}: {cels[3]}")
                    ids = sorted(set(re.findall(r"IMP-\d+", cels[2] + " " + cels[3])))
                    if aguardando.strip().lower() in VAZIO or (ids and not any(i in aguardando for i in ids)):
                        erro("STATE.md", f"pergunta sem resposta no Ledger ({cels[0]}, {', '.join(ids) or 'sem ID'}) "
                                         "não aparece em 'Aguardando o usuário'.")

    # --- findings em andamento de outra sessão
    for fid, f in findings.items():
        if f["status"] == "IN_PROGRESS" and sessao and sessao not in f["executor"]:
            erro("IMPROVEMENT_LEDGER.md", f"{fid} está IN_PROGRESS com executor de outra sessão "
                                          f"('{f['executor']}'). Na retomada ele vira APPROVED, com linha no "
                                          "Histórico: 'órfão da sessão <a que atribuiu>'.")

# --- STATE: em andamento não pode citar instâncias de outra sessão
for cels in em_andamento:
    if cels and cels[0] not in VAZIO and sessao and len(cels) >= 2 and re.search(r"\bS\d{2,}\b", cels[1]) \
            and sessao not in cels[1]:
        erro("STATE.md", f"'Em andamento' ainda lista '{cels[0]}' de outra sessão ({cels[1]}). Órfãos tratados "
                         "saem dessa tabela e vão para 'Próxima ação' ou 'Não confiar sem checar'.")

# ----------------------------------------------------------------- histórico apagado?
def referencia(nome):
    """Versão de referência: última checagem OK (.checkpoint/) ou, sem ela, o último commit."""
    snap = os.path.join(SNAP, nome)
    if os.path.exists(snap):
        with open(snap, encoding="utf-8-sig") as f:
            return f.read(), f".checkpoint/{nome}"
    try:
        r = subprocess.run(["git", "-C", RAIZ, "show", "HEAD:" + nome], capture_output=True, timeout=20)
        if r.returncode == 0:
            return r.stdout.decode("utf-8", "replace"), f"git show HEAD:{nome}"
    except Exception:
        pass
    return None, None


def marcas_ledger(texto):
    ids = set(re.findall(r"^#### (IMP-\d+)", texto, re.M))
    runs = set(re.findall(r"^## (RUN-[\w-]+)", texto, re.M))
    hist = {}
    for titulo, corpo in secoes(sem_comentarios(texto), 4).items():
        m = re.match(r"(IMP-\d+)", titulo)
        if m:
            hist[m.group(1)] = sum(1 for c in linhas_tabela(corpo) if len(c) >= 2 and "→" in c[1])
    return ids, runs, hist


def marcas_plan(texto):
    diario = texto.split("Diário de sessões", 1)[-1]
    return (set(re.findall(r"^### .*?\b(S\d{2,})\b", diario, re.M)),
            set(re.findall(r"^\|\s*([CD]\d+)\s*\|", texto, re.M)))


restaurar = ("Restaure a versão de referência ({ref}) e reaplique por edição pontual só as mudanças "
             "desta sessão. Nunca recrie o arquivo a partir do template quando ele já existe.")
if ledger is not None:
    ref, origem = referencia("IMPROVEMENT_LEDGER.md")
    if ref:
        ids0, runs0, hist0 = marcas_ledger(ref)
        ids1, runs1, hist1 = marcas_ledger(ledger)
        sumiu = sorted(ids0 - ids1) + sorted(runs0 - runs1)
        if sumiu:
            erro("IMPROVEMENT_LEDGER.md", f"histórico apagado: sumiram {', '.join(sumiu)}. " +
                 restaurar.format(ref=origem))
        encolheu = [f for f in hist0 if f in hist1 and hist1[f] < hist0[f]]
        if encolheu:
            erro("IMPROVEMENT_LEDGER.md", f"linhas de Histórico apagadas em {', '.join(sorted(encolheu))}. " +
                 restaurar.format(ref=origem))
if plan is not None:
    ref, origem = referencia("PLAN.md")
    if ref:
        (s0, c0), (s1, c1) = marcas_plan(ref), marcas_plan(plan)
        sumiu = sorted(s0 - s1) + sorted(c0 - c1)
        if sumiu:
            erro("PLAN.md", f"conteúdo apagado: sumiram {', '.join(sumiu)} (entradas do Diário, critérios ou "
                            "decisões). " + restaurar.format(ref=origem))


# ----------------------------------------------------------------- --resumo
if RESUMO:
    def bloco(titulo):
        return " ".join(l.strip() for l in sec_state.get(titulo, "").splitlines() if l.strip()) or "—"
    print(f"Sessão anterior: {sessao or '?'} · Modo: {modo or '?'} · Estado: {estado or '?'} · "
          f"Atualizado em: {campo(state, 'Atualizado em') or '?'}")
    print(f"Objetivo: {bloco('Objetivo')}")
    print(f"Onde parei: {bloco('Onde parei')}")
    print(f"Próxima ação (segundo o STATE.md): {bloco('Próxima ação')}")
    print(f"Aguardando o usuário: {bloco('Aguardando o usuário')}")
    print(f"Não confiar sem checar: {bloco('Não confiar sem checar')}")
    if plan is not None:
        crit = [f"{c[0]}={c[3]}" for c in linhas_tabela(plan.split('## 2.', 1)[-1].split('## 3.', 1)[0])
                if len(c) >= 4 and re.fullmatch(r"C\d+", c[0])]
        if crit:
            print(f"Critérios: {', '.join(crit)}")
    if ledger is not None:
        abertos = [f"{k} {v['status']}" for k, v in sorted(findings.items())
                   if v["status"] not in ("VERIFIED", "REJECTED", "DEFERRED")]
        print(f"Execução ativa: {campo(ledger, 'Execução ativa') or '—'} · "
              f"Fase/iteração: {campo(ledger, 'Fase / iteração') or '—'}")
        print(f"Findings abertos: {', '.join(abertos) or 'nenhum'} · total: {len(findings)}")
        print(f"Atribuições sem relatório (Ledger): {'; '.join(atribuicoes_abertas) or 'nenhuma'}")
        print(f"Perguntas sem resposta (Ledger): {'; '.join(perguntas_abertas) or 'nenhuma'}")
    print(f"\nInconsistências encontradas: {len(erros)}"
          + (" (rode sem --resumo para ver e corrigir)" if erros else ""))
    print("Para detalhes, leia só a seção necessária (o bloco do finding, a §2 do PLAN), não o arquivo inteiro.")
    sys.exit(0)

# ----------------------------------------------------------------- saída
for linha in erros + avisos:
    print(linha)
if erros:
    print(f"\n{len(erros)} erro(s). Corrija e rode de novo: python tools/checar_estado.py")
    sys.exit(1)
os.makedirs(SNAP, exist_ok=True)
for nome in ARQUIVOS:
    if os.path.exists(os.path.join(RAIZ, nome)):
        shutil.copy2(os.path.join(RAIZ, nome), os.path.join(SNAP, nome))
with open(os.path.join(SNAP, "LEIA.txt"), "w", encoding="utf-8") as f:
    f.write("Cópia automática do último checkpoint OK, gravada por tools/checar_estado.py.\n"
            "Serve para detectar e restaurar histórico apagado. Não edite.\n")
print(f"OK: STATE.md, PLAN.md e Ledger coerentes para a sessão {sessao or '?'}. Cópia de referência em .checkpoint/.")
sys.exit(0)
