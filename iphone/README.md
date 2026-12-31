# App de iPhone e iPad do MCC Praises

O app é o próprio site dentro de um app nativo, feito com o [Capacitor](https://capacitorjs.com). O site
vai dentro do app, então ele abre sem internet. Os louvores continuam vindo da API: letra ou cifra
nova aparece sem precisar de versão nova do app.

O app também tem:

- links de listas e de louvores (WhatsApp, por exemplo) que abrem direto nele;
- o menu de compartilhar do iPhone;
- a tela sempre acesa enquanto um louvor está aberto.

## O que precisa

- Um Mac com o Xcode atual, aberto ao menos uma vez.
- [Node 24](https://nodejs.org) ou mais novo.
- Uma conta paga do Apple Developer Program.

## Gerar o app

```sh
git clone https://github.com/arthurdeol/mcc-frontend.git
cd mcc-frontend
npx yarn@1.22.22 install --frozen-lockfile
cd iphone
npm ci
npm run open
```

O último comando monta o site, coloca no app e abre o Xcode. Repita só ele depois de cada mudança.
**Não use o Xcode sem rodar esse comando antes:** o app ficaria com o site antigo, ou sem site.

## Primeira vez, no Xcode

1. Clique em **App** (projeto) > alvo **App** > **Signing & Capabilities**.
2. Em **Team**, escolha a sua conta. O Xcode registra o identificador `com.mccsongbook.praises` sozinho.
   Se ele já existir, troque em **Bundle Identifier** e avise, porque ele também vai no site (veja abaixo).
   Depois do primeiro envio para a Apple, ele não pode mais mudar.
3. Confira que **Associated Domains** tem `applinks:mccsongbook.netlify.app`.
4. Ligue um iPhone, escolha-o no topo e clique em **Run**.

A escolha da conta muda o arquivo `project.pbxproj`. O repositório é público, então não precisa enviar
essa mudança.

## Links que abrem no app

O iPhone só abre um link no app se o site confirmar que o app é dele. Falta publicar no site um arquivo
com o **Team ID** da conta (10 letras e números, em <https://developer.apple.com/account>, em *Membership
details*). Ele não é secreto. Mande para quem cuida do site, que vai criar
`public/.well-known/apple-app-site-association`:

```json
{
  "applinks": {
    "details": [
      {
        "appIDs": ["TEAMID.com.mccsongbook.praises"],
        "components": [{ "/": "/shared-praises-list/*" }, { "/": "/praise/*" }]
      }
    ]
  }
}
```

e, no `netlify.toml`, o tipo dele (`Content-Type = "application/json"`). Sem isso, tudo funciona, mas os
links continuam abrindo no Safari. Instale o app de novo depois que o arquivo estiver no site.

Para testar antes, abra no Safari do iPhone um endereço como
`mccpraises://shared-praises-list/<código da lista>`.

## Enviar para o TestFlight

1. Em <https://appstoreconnect.apple.com>, em **Apps**, crie um app iOS: nome **MCC Praises** (se já
   existir, outro parecido), idioma inglês, o identificador acima.
2. No Xcode, escolha **Any iOS Device** no topo e **Product > Archive**.
3. Na janela que abre, **Distribute App > App Store Connect > Upload**. Deixe marcada a opção que
   cuida do número da versão: cada envio precisa de um número maior.
4. No App Store Connect, em **TestFlight**, crie um grupo de testadores externos, adicione a versão e
   preencha o que a Apple pede (descrição do teste e e-mail de contato).
5. Depois que a Apple aprovar, ligue o **link público** do grupo e mande para as pessoas.

Para a análise, em **Test Information** ou **Review Notes**, ajuda explicar (em inglês):

> MCC Praises is the songbook of our church, used by musicians and singers during services: lyrics,
> chords, sheet music and shared service lists, available offline. No login is needed. The app opens
> shared lists from links, keeps the screen on while a song is open, and uses the system share sheet.

**Cada versão para de abrir 90 dias depois do envio.** Envie outra antes disso, mesmo sem mudanças:
`git pull`, os comandos acima e os passos 2 a 4.

## Como é por dentro

| Onde | O quê |
| --- | --- |
| `capacitor.config.json` | nome e identificador do app |
| `scripts/build.js` | monta o site em `www/` e junta o que está em `native/` |
| `native/bridge.js` | o que o iPhone oferece ao site (`window.mccApp`), usado em `src/services/nativeApp.js` |
| `native/style.css` | a fonte do site, para funcionar sem internet |
| `ios/` | o projeto do Xcode, com o ícone e a tela de abertura |

O GitHub monta o app num Mac e o abre em simuladores de iPhone e iPad a cada mudança daqui
(`.github/workflows/iphone.yml`). As fotos ficam na página da execução, em **Artifacts**.
