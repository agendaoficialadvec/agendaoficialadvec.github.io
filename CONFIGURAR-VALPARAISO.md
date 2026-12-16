# Agenda ADVEC Valparaíso — como colocar no ar

O site do Valparaíso é **totalmente separado** do de Sobradinho: tem Firebase próprio (banco, usuários e regras) e endereço próprio. Mexer em um não afeta o outro.

## 1) Criar o projeto no Firebase (≈ 5 min)

1. Acesse https://console.firebase.google.com → **Adicionar projeto** → nome sugerido: `agenda-advec-valparaiso` (pode desativar o Google Analytics).
2. **Build → Authentication → Vamos começar** → ative **Google** e **E-mail/senha** (a tela de login usa os dois).
3. **Build → Firestore Database → Criar banco de dados** → modo **produção** → região **southamerica-east1 (São Paulo)**.
4. Na aba **Regras** do Firestore, apague o que existe, cole o bloco abaixo e clique em **Publicar**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function userDoc() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data;
    }
    function isAuthed() { return request.auth != null; }
    function isAdmin() { return isAuthed() && userDoc().role == 'admin'; }
    function isEditor() { return isAuthed() && (userDoc().role == 'admin' || userDoc().role == 'editor'); }
    function isApproved() { return isAuthed() && userDoc().approved == true; }
    function isOwnerEmail() { return isAuthed() && request.auth.token.email == 'wllnbrgs@gmail.com'; }

    match /users/{uid} {
      allow read: if isAuthed() && request.auth.uid == uid;
      allow read: if isAdmin();
      allow update, delete: if isAdmin();
      allow create: if isAuthed() && request.auth.uid == uid && (
        ( isOwnerEmail()
          && request.resource.data.role == 'admin'
          && request.resource.data.approved == true )
        ||
        ( request.resource.data.role == 'pending'
          && request.resource.data.approved == false )
      );
      allow update: if isAuthed() && request.auth.uid == uid && isOwnerEmail();
    }

    match /events/{id}           { allow read: if isApproved(); allow create, update, delete: if isEditor() && isApproved(); }
    match /overrides/{id}        { allow read: if isApproved(); allow create, update, delete: if isEditor() && isApproved(); }
    match /cancelled/{id}        { allow read: if isApproved(); allow create, delete: if isEditor() && isApproved(); }
    match /people/{id}           { allow read: if isApproved(); allow create, update, delete: if isEditor() && isApproved(); }
    match /locations/{id}        { allow read: if isApproved(); allow create, update, delete: if isEditor() && isApproved(); }
    match /ministryLabels/{id}   { allow read: if isApproved(); allow create, update, delete: if isAdmin(); }
    match /customMinistries/{id} { allow read: if isApproved(); allow create, update, delete: if isAdmin(); }
    match /specialPeriods/{id}   { allow read: if isApproved(); allow create, update, delete: if isEditor() && isApproved(); }
    match /monthlyNotices/{id}   { allow read: if isApproved(); allow create, update, delete: if isEditor() && isApproved(); }
    match /config/{id}           { allow read: if isApproved(); allow create, update, delete: if isAdmin(); }

    // Gabinetes pastorais: só quem tem permissão no cadastro do usuário
    match /gabinetes/{id} {
      allow read: if isApproved() && (isAdmin() || userDoc().get('gabinetes','none') in ['view','edit']);
      allow create, update, delete: if isApproved() && (isAdmin() || userDoc().get('gabinetes','none') == 'edit');
    }
  }
}
```

5. **Configurações do projeto (engrenagem) → Seus aplicativos → ícone Web `</>`** → registre o app (qualquer apelido) → copie o bloco `firebaseConfig`.
6. Abra o `index-valparaiso.html` num editor de texto, procure `COLE_AQUI` e troque pelos 6 valores copiados (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId). *Se preferir, me mande esse bloco aqui no chat que eu preencho.*

## 2) Publicar o site

1. No GitHub, crie um **repositório novo** (ex.: `agendavalparaiso`) — não use o de Sobradinho.
2. Renomeie o arquivo para **`index.html`** e envie para o repositório (Add file → Upload files).
3. **Settings → Pages →** Branch `main` / pasta `/ (root)` → Save. O endereço será parecido com `https://SEU-USUARIO.github.io/agendavalparaiso/`.
4. No Firebase: **Authentication → Configurações → Domínios autorizados → Adicionar domínio** → `SEU-USUARIO.github.io`.

## 3) Usuários

- Entre primeiro com **wllnbrgs@gmail.com**: vira **administrador** automaticamente.
- O Pr. Márcio Nascimento entra com o e-mail dele (`marciofernandesn2017@gmail.com`) e fica "aguardando aprovação". Em **Configurações → Usuários**, aprove como **Editor** (ou Administrador) e defina o acesso aos **Gabinetes**.
- Ninguém mais tem acesso: só entra quem o administrador aprovar.

## 4) Dados (pregadores, professores, avisos e Profetizando)

Os cadastros de Sobradinho ficam no banco de Sobradinho, então não passam sozinhos para o novo site. Caminho:

1. No site de Sobradinho: **Configurações → Backup → Exportar** (baixa um arquivo `.json`).
2. Envie esse arquivo no chat. Eu devolvo um arquivo de importação **só com** pregadores e professores, Avisos do mês e o Profetizando (04 a 06/01/2027, 20h, sem pregadores). Períodos especiais e os demais eventos ficam de fora.
3. No site do Valparaíso: **Configurações → Backup → Importar** (modo **Mesclar**).

## Estrutura de cultos já embutida

| Período | Cultos |
|---|---|
| Domingo (sempre) | EDP 9h · Celebração 10h · Celebração 18h30 |
| Santa Ceia de domingo (1º domingo; pula se for dia 1) | até 31/12/2026: EDP 9h, Santa Ceia 9h30 e 18h30 (Pr. Silas Malafaia) · a partir de 01/01/2027: só Santa Ceia 10h + Celebração 18h30, sem EDP |
| Dez/2026 | Segunda: Culto da Palavra 20h (3ª segunda: Santa Ceia, Pr. Márcio Nascimento) · Quarta: Culto da Vitória 20h · 3ª quinta: Santa Ceia Regional 20h (Pr. Cesar Carreira) |
| Jan/2027 em diante | Quarta: Culto da Palavra e da Vitória 20h (3ª quarta: Santa Ceia, Pr. Márcio Nascimento) · 3ª terça: Santa Ceia Regional 20h (Pr. Cesar Carreira) |

Mudanças futuras: **Configurações → Cultos Fixos → Nova mudança**.
