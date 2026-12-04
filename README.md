# ⚽ Society – Pagamentos

Site leve, feito para celular (React + Vite), para a galera pagar o futebol do dia.
Os dados ficam num único JSON no **Firebase Realtime Database** (plano gratuito), acessado direto pela API REST,
sem biblioteca do Firebase, para o site abrir rápido no 4G.
Só o admin confirma pagamentos, cria jogos e informa times e placar.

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
5. **App web**: *Configurações do projeto (⚙️) > Seus apps > ícone `</>`*, registre um app e copie do `firebaseConfig` o `apiKey` e o `databaseURL`.

## 2. Rodar no computador

```bash
cp .env.example .env   # preencha com os valores do firebaseConfig
npm install
npm run dev
```

| Variável no `.env`           | Campo no `firebaseConfig` |
| ---------------------------- | ------------------------- |
| `VITE_FIREBASE_API_KEY`      | `apiKey`                  |
| `VITE_FIREBASE_DATABASE_URL` | `databaseURL`             |

> Esses valores **não são segredos** (ficam visíveis em qualquer site Firebase). A segurança vem das regras do banco + login do admin.

## 3. Publicar de graça na Netlify

1. Envie o código para um repositório no GitHub (pode ser privado).
2. Em <https://app.netlify.com>, clique em **Add new project > Import an existing project** e escolha o repositório.
3. Build: `npm run build`, pasta de publicação `dist` (a Netlify detecta o Vite sozinha).
4. Em **Environment variables**, adicione as variáveis `VITE_FIREBASE_*` com os mesmos valores do `.env` e faça o deploy.
5. Para tirar o selo "Powered by Netlify": **Project configuration > General > Powered by Netlify badge** e desligue.

A cada `git push`, a Netlify publica a nova versão sozinha.

### Entrar como admin
Toque em **Área do admin** (no fim da tela inicial ou no seu perfil), ou abra o site com `/admin` no final, e entre com o
e-mail e a senha do usuário criado em **Firebase > Authentication > Users**. O celular guarda o login.

### Por que é tudo gratuito
- **Netlify (plano Free)**: hospeda o site (só arquivos estáticos, sem servidor).
- **Firebase plano Spark**: gratuito e **sem cartão de crédito**, então não há como gerar cobrança.
  Limites: 1 GB armazenado, 10 GB/mês de download e 100 conexões simultâneas.
  O banco deste site tem poucos KB. Mesmo com 30 jogadores abrindo várias vezes por dia, o uso fica bem abaixo de 1% do limite.
  Se algum limite estourasse, o Firebase só pausaria o banco até o mês seguinte, sem cobrar nada.

## 4. Uso no dia a dia

**Jogador** (abas *Pagar* e *Jogo*)
- Abre o link do grupo e escolhe o nome (fica salvo no celular). Depois disso, entra direto.
- A aba **Pagar** mostra **quanto a pessoa deve**: o jogo do link, os jogos do mês em que jogou e ainda não pagou e as pendências de meses anteriores.
  Já vem tudo marcado, e dá para desmarcar o que não quiser pagar agora.
- Na barra de baixo: **Copiar Pix** (copia e cola com o valor certo), paga no app do banco e toca em **Já paguei** (dois toques, para evitar engano).
  Fica 🟡 até o admin confirmar.
- **Pagar por outra pessoa**: escolhe uma ou mais pessoas e vê o que cada uma deve. Os nomes de quem está devendo aparecem primeiro.
- A aba **Jogo** mostra o placar, os times e quem já pagou em cada dia (● verde pago, ● amarelo pendente, ● vermelho em aberto).

**Admin** (`#/admin`, abas na parte de baixo)
- **Início**: crie o jogo (data + valor por pessoa) e toque em **WhatsApp** para mandar o link no grupo.
  Em **Para confirmar**, toque no ✓ para confirmar tudo de uma pessoa. Toque no nome para ver os detalhes ou recusar um item.
- **Jogos**: resumo do mês (recebido / em aberto). Toque num jogo para informar o placar e montar os times **só com quem jogou**.
  Dá também para marcar como pago quem pagou em dinheiro, ou apagar o jogo.
- **Galera**: devedores de meses anteriores (com o botão *Quitar*) e a lista de jogadores (editar nome, remover, juntar nomes repetidos).
- **Ajustes**: chave Pix, **seu nome e cidade** e o seu nome de jogador. Você entra como pago em todo jogo que cria.
  Com nome e cidade preenchidos, o botão **Copiar Pix** gera um *Pix copia e cola* com o valor exato: a pessoa só cola no app do banco.
- **Virada de mês (automática)**: no primeiro acesso do admin num mês novo, o que ficou em aberto vai para *Devedores* com o valor daquele jogo, e os jogos do mês anterior são apagados.

### Pensado para celular
- Os botões principais ficam embaixo, ao alcance do polegar. Todos têm pelo menos 44 px de altura.
- O botão **voltar** do Android e **arrastar para baixo** fecham os painéis. O voltar também sai da edição de um jogo.
- Abre na hora com a última cópia dos dados salva no celular e atualiza sozinho em tempo real.
- **Compartilhar** pelo menu do celular, além do WhatsApp.
- Dá para instalar como app: no navegador, toque em **Adicionar à tela inicial**.
- O modo escuro acompanha o celular.

## Estrutura

```
src/
  App.jsx            rotas por hash, carga do banco, identificação
  firebase.js        acesso ao Firebase via REST: tempo real (EventSource), escrita e login do admin
  useVoltar.js       botão voltar do celular fecha painéis/telas
  data.js            regras: datas, totais, virada de mês, mesclagem, links
  components.jsx     busca de jogadores, etiquetas de status
  screens/           Identificar, Jogo, Admin
database.rules.json  regras de segurança do Realtime Database
```

## Testar localmente com o emulador (opcional)

```bash
npx firebase-tools emulators:start --only database,auth --project demo-futebol
# em outro terminal, com VITE_USE_EMULATOR=1 e VITE_FIREBASE_API_KEY=qualquer-coisa no .env
# e VITE_FIREBASE_DATABASE_URL=http://127.0.0.1:9000?ns=demo-futebol-default-rtdb
npm run dev
```
