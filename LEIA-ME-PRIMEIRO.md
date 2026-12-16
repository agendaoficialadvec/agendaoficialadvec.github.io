# Agenda ADVEC — pacote único (todas as igrejas)

Endereços finais:

- https://agendaoficialadvec.github.io/advecsobradinho/
- https://agendaoficialadvec.github.io/advecvalparaiso/
- https://agendaoficialadvec.github.io/ (página inicial com a lista de igrejas)

## Como o pacote está organizado

```
agendaoficialadvec.github.io/        ← este é o NOME do repositório no GitHub
├── index.html                       página inicial (lista das igrejas)
├── core/                            CÓDIGO COMPARTILHADO (uma vez só, vale para todas)
│   ├── app.js  app.css  body.html  boot.js
│   ├── theme.js                     TEMA DO ANO (Unidade 2027) — troca aqui e vale para todas
│   └── logo.jpg  icon.svg  apple-touch-icon.jpg
├── advecsobradinho/                 só 2 arquivos: index.html + config.js
├── advecvalparaiso/                 só 2 arquivos: index.html + config.js
├── teste/                           para testar melhorias antes de liberar (precisa de Firebase de teste)
└── modelo/                          ponto de partida para igreja nova (ex.: Planaltina)
```

**O que é separado em cada igreja** (`config.js` da pasta): nome, dirigente, locais, estrutura dos
cultos (dias e horários) e o projeto Firebase próprio. Banco de dados, usuários e regras de
segurança ficam no Firebase de cada igreja, então **uma não interfere na outra**.

**O que é compartilhado** (`core/`): todo o resto. Uma melhoria feita ali chega nas três igrejas
de uma vez, ao subir o arquivo.

---

## PASSO A PASSO — publicar (uma única vez)

### 1) Criar o repositório
1. Entre no GitHub com a conta **agendaoficialadvec**.
2. **+ → Novo repositório**. Nome **exatamente**: `agendaoficialadvec.github.io`
3. Marque **Público** e crie.

### 2) Enviar os arquivos
1. No repositório vazio, clique em **uploading an existing file** (ou **Adicionar arquivo → Fazer upload de arquivos**).
2. Descompacte este zip no computador e **arraste o CONTEÚDO da pasta** (`core`, `advecsobradinho`,
   `advecvalparaiso`, `teste`, `modelo`, `index.html`, `LEIA-ME-PRIMEIRO.md`, `COMO-ADICIONAR-IGREJA.md`)
   para a janela do GitHub. Arrastar as pastas mantém a estrutura.
3. Confira que no fim da lista aparecem os caminhos com barra (ex.: `core/app.js`) e clique **Commit changes**.

### 3) Ligar o GitHub Pages
**Configurações → Pages → Fonte: "Implantar a partir de uma ramificação" → Ramo `main` / `(raiz)` → Salvar.**
Em 1–2 minutos o site abre em `https://agendaoficialadvec.github.io/`.

### 4) Liberar o novo endereço no Firebase (de CADA igreja) ⚠️ obrigatório
Sem isso o login com Google dá erro de domínio não autorizado.

1. Console do Firebase → projeto **agenda-advec-sobradinho** → **Authentication → Configurações → Domínios autorizados**.
2. **Adicionar domínio** → `agendaoficialadvec.github.io` → Adicionar.
3. Repita no projeto **agenda-advec-valparaiso**.

### 5) Testar
Abra cada endereço, entre com sua conta e confira. Como o endereço mudou, **cada pessoa precisa
entrar de novo uma vez** (o navegador guarda o login por endereço). Os dados continuam todos lá,
porque o banco de dados é o mesmo de antes.

### 6) Avisar os endereços antigos (opcional, recomendado)
Em cada repositório antigo (`advecsobradinho/agendaoficial` e `advecvalparaiso/agendaoficial`),
substitua o `index.html` pelo arquivo da pasta `antigos-redirecionar/` correspondente
(`sobradinho` ou `valparaiso`). Quem abrir o link antigo é levado ao novo automaticamente.

---

## Rotina do dia a dia

| O que fazer | Onde mexer |
|---|---|
| Melhoria no sistema para todas as igrejas | `core/app.js` (ou `app.css`, `body.html`) |
| Trocar o tema do ano (todas de uma vez) | `core/theme.js` |
| Mudar cultos/dias/dirigente de UMA igreja | `config.js` da pasta dela (ou, para mudanças simples de dia, "Nova mudança" na aba Cultos Fixos da própria agenda) |
| Testar algo antes de liberar | suba na pasta `teste/` primeiro |
| Nova igreja | veja `COMO-ADICIONAR-IGREJA.md` |

Depois de subir um arquivo, aguarde 1–2 minutos e atualize a página com **Ctrl + Shift + R**.

## Backup
Cada igreja tem o seu: **Configurações → Backup → Exportar**. O arquivo só é aceito na igreja de
origem (o sistema confere o nome do projeto no backup).
