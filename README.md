# ⚽ Futebol – Pagamentos

Site leve (React + Vite) para a galera registrar o pagamento do futebol do dia.
Os dados ficam num único JSON no **Firebase Realtime Database** (plano gratuito).
Só o admin confirma pagamentos, cria jogos e informa times/placar.

- Jogador: `https://SEU-SITE/#/dia/2026-12-04` (link que o admin manda no grupo)
- Admin: `https://SEU-SITE/#/admin`

## 1. Criar o projeto no Firebase (uma vez, ~10 min)

1. Acesse <https://console.firebase.google.com> e clique em **Adicionar projeto** (pode desativar o Google Analytics).
2. **Realtime Database**: menu *Build > Realtime Database > Criar banco de dados*. Escolha a região (ex.: `us-central1`) e o **modo bloqueado**.
3. **Login do admin**: *Build > Authentication > Começar* e ative **E-mail/senha**.
   Depois, na aba **Usuários**, clique em **Adicionar usuário** e crie o seu (e-mail + senha).
   Copie o **UID do usuário** que aparece na lista.
4. **Regras do banco**: abra `database.rules.json`, troque as **duas** ocorrências de `COLE_AQUI_SEU_UID` pelo seu UID,
   cole o conteúdo em *Realtime Database > Regras* e clique em **Publicar**.
5. **App web**: *Configurações do projeto (⚙️) > Seus apps > ícone `</>`*, registre um app e copie os valores do `firebaseConfig`.

## 2. Rodar no computador

```bash
cp .env.example .env   # preencha com os valores do firebaseConfig
npm install
npm run dev
```

| Variável no `.env`             | Campo no `firebaseConfig` |
| ------------------------------ | ------------------------- |
| `VITE_FIREBASE_API_KEY`        | `apiKey`                  |
| `VITE_FIREBASE_AUTH_DOMAIN`    | `authDomain`              |
| `VITE_FIREBASE_DATABASE_URL`   | `databaseURL`             |
| `VITE_FIREBASE_PROJECT_ID`     | `projectId`               |
| `VITE_FIREBASE_APP_ID`         | `appId`                   |

> Esses valores **não são segredos** (ficam visíveis em qualquer site Firebase). A segurança vem das regras do banco + login do admin.

## 3. Publicar de graça na Vercel

1. Envie o código para um repositório no GitHub (pode ser privado).
2. Em <https://vercel.com>, entre com o GitHub (plano **Hobby**, gratuito, sem cartão) e clique em **Add New > Project**.
3. Importe o repositório. A Vercel detecta o Vite sozinha (build `npm run build`, saída `dist`).
4. Em **Environment Variables**, adicione as 5 variáveis `VITE_FIREBASE_*` com os mesmos valores do `.env` e clique em **Deploy**.
5. No Firebase, em *Authentication > Configurações > Domínios autorizados*, adicione o domínio do site
   (ex.: `futebol-da-galera.vercel.app`) para o login do admin funcionar.

A cada `git push`, a Vercel publica a nova versão sozinha.

### Por que é tudo gratuito
- **Vercel Hobby**: hospeda o site (só arquivos estáticos, sem servidor).
- **Firebase plano Spark**: gratuito e **sem cartão de crédito**, então não há como gerar cobrança.
  Limites: 1 GB armazenado, 10 GB/mês de download e 100 conexões simultâneas.
  O banco deste site tem poucos KB. Mesmo com 30 jogadores abrindo várias vezes por dia, o uso fica bem abaixo de 1% do limite.
  Se algum limite estourasse, o Firebase só pausaria o banco até o mês seguinte, sem cobrar nada.

## 4. Uso no dia a dia

**Admin (`#/admin`)**
1. No primeiro acesso: faça login e escolha/cadastre **seu nome de jogador** (você entra como pago em todo jogo).
   Em *Configurações*, informe a **chave PIX**.
2. Acabou o jogo: **Criar jogo** com a data e o valor e toque em **Enviar no WhatsApp** (ou *Copiar link*).
3. Em **Editar**, monte o Time A e o Time B **só com quem jogou** e informe o placar.
   ⚠️ Quem está num time e não pagou vira devedor na virada do mês. Por isso, jogos sem times aparecem com aviso.
4. Em **Confirmar pagamentos**, confirme ou recuse os pagamentos pendentes.
   Pagou em dinheiro? Use *Editar > Marcar pago*.
5. **Virada de mês (automática)**: no primeiro acesso do admin num mês novo, tudo que ficou pendente
   (ou quem jogou e não registrou) vai para **Devedores** com o valor daquele jogo, e os jogos do mês anterior são apagados.
6. **Jogadores**: renomear ou remover. Remover alguém que tem registros pede para **mesclar** com outro nome (para duplicados).

**Jogador**
- Abre o link, escolhe o nome (fica salvo no celular), toca em **Paguei este jogo** e o pagamento fica *pendente* até o admin confirmar.
- Pode **pagar para outro jogador**, trocar o dia no topo (✅ pago · 🟡 pendente · 🔴 jogou e não pagou)
  e pagar **dívidas de meses anteriores** (suas ou da galera).

## Estrutura

```
src/
  App.jsx            rotas por hash, carga do banco, identificação
  firebase.js        init + helpers (o login só carrega na área admin)
  data.js            regras: datas, totais, virada de mês, mesclagem, links
  components.jsx     busca de jogadores, etiquetas de status
  screens/           Identificar, Jogo, Admin
database.rules.json  regras de segurança do Realtime Database
```

## Testar localmente com o emulador (opcional)

```bash
npx firebase-tools emulators:start --only database,auth --project demo-futebol
# em outro terminal, com VITE_USE_EMULATOR=1 no .env
# e VITE_FIREBASE_DATABASE_URL=http://127.0.0.1:9000?ns=demo-futebol-default-rtdb
npm run dev
```
