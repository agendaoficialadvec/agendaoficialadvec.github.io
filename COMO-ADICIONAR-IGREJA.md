# Como adicionar uma igreja nova (ex.: Planaltina)

Leva uns 15 minutos. Tudo acontece na conta Google/GitHub única; cada igreja ganha só um projeto
Firebase próprio e uma pasta.

## 1) Projeto Firebase novo (um por igreja)
Mesma conta Google de sempre. Siga o `CONFIGURAR-VALPARAISO.md` (já entregue) trocando o nome:

1. **Adicionar projeto** → nome `agenda-advec-planaltina` (sem Google Analytics).
2. **Authentication → Começar** → ativar **Google** e **E-mail/senha**.
3. **Authentication → Configurações → Domínios autorizados** → adicionar `agendaoficialadvec.github.io`.
4. **Firestore Database → Criar banco** (modo produção, região `southamerica-east1`).
5. **Firestore → Regras** → colar o mesmo bloco de regras do `CONFIGURAR-VALPARAISO.md` (inclui `gabinetes`) → Publicar.
6. **Configurações do projeto → Seus aplicativos → `</>` (Web)** → registrar o app → copiar o bloco `firebaseConfig`.

> O Firestore gratuito vale para 1 banco por projeto. Por isso um projeto Firebase por igreja
> (todos na mesma conta, sem custo).

## 2) Pasta nova no repositório
1. Copie a pasta `modelo/` e renomeie para o nome da igreja, por exemplo `advecplanaltina`.
2. Abra o `config.js` dessa pasta e ajuste:
   - `slug`, `churchName`, `shortName`, `leaderName`, `backupApp`, `defaultLocation`;
   - **cole o `firebaseConfig`** no bloco `firebase` (substituindo os `COLE_AQUI_...`);
   - o bloco **Estrutura de cultos** (dias, horários, nomes) — o comentário no topo explica.
3. Suba a pasta para o repositório (**Adicionar arquivo → Fazer upload**).
4. Adicione a linha da igreja no `index.html` da raiz (copie uma das linhas `<a href=...>`).

Endereço: `https://agendaoficialadvec.github.io/advecplanaltina/`

## 3) Primeiro acesso
Entre com `wllnbrgs@gmail.com` (administrador automático). Depois cadastre os usuários em
**Configurações → Usuários**, pregadores em **Pregadores(as)** e, se quiser aproveitar os cadastros
de outra igreja, use **Backup → Importar (Mesclar)**.

Se me pedir, eu monto a pasta da Planaltina já com a estrutura de cultos dela.
