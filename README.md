# NEXUS

Application communautaire indépendante pour les joueurs, conçue avec Expo,
React Native et TypeScript pour Android et le Web. NEXUS n’est ni affiliée à
Moonton ni approuvée par Mobile Legends: Bang Bang.

## Démarrer

```sh
npm install
npm run web
```

Pour Android, lancez `npm run android` ou ouvrez le projet dans Expo Go après
`npm start`. Vérifiez les types avec `npm run typecheck`.

## Neon

Neon est la base de données prévue pour le projet. Sa chaîne de connexion doit
rester côté serveur : ne la préfixez jamais avec `EXPO_PUBLIC_` et ne l’ajoutez
pas au code client. Après avoir renouvelé la chaîne de connexion partagée dans
le chat Neon, copiez `.env.example` vers `.env`, puis remplissez `DATABASE_URL`
et `AUTH_SECRET` avec des secrets neufs.

```sh
openssl rand -hex 32
# placez la valeur dans AUTH_SECRET dans votre fichier .env, jamais dans le chat
npm run db:migrate
npm run api
```

Le serveur écoute sur le port 4000. Renseignez `EXPO_PUBLIC_API_URL` avec
l’adresse accessible depuis votre appareil et redémarrez Expo. Dans Codespaces,
utilisez l’URL transférée du port 4000; `localhost` sur un téléphone désigne le
téléphone, pas votre poste de développement. Configurez `CORS_ORIGINS` avec
l’origine Web publiée avant tout déploiement.

## Comptes, connexion Google et récupération

Les routes `/login` et `/register` acceptent l’e-mail et le mot de passe; les
comptes existants peuvent encore se connecter avec leur identifiant. Les mots de
passe doivent faire au moins 12 caractères (72 octets maximum). Appliquez la
migration `007_account_auth.sql` avant de lancer l’API mise à jour.

Pour Google, configurez `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` et
`GOOGLE_REDIRECT_URI` dans l’environnement serveur. Enregistrez exactement
`GOOGLE_REDIRECT_URI` comme URI de redirection autorisée dans Google Cloud
Console; elle doit pointer vers
`https://<origine-api>/api/auth/google/callback`. Le retour Web NEXUS est
`https://<origine-app>/auth/callback`; ajoutez son origine à `CORS_ORIGINS`.
Les applications natives reviennent vers le schéma `nexus://auth/callback`.
Le flux utilise `state`, PKCE et un code d’échange à usage unique.
Les URL transférées d’un Codespace peuvent changer : actualisez l’URI Google
et ces variables si l’origine de l’API change.

La récupération de mot de passe nécessite un serveur SMTP (`SMTP_HOST`,
`SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`) et l’origine publique
de l’application dans `APP_PUBLIC_URL`. Les jetons sont à usage unique et
expirent après une heure. Les identifiants OAuth client, secrets SMTP et secrets
serveur ne doivent jamais être ajoutés aux variables `EXPO_PUBLIC_*`.

L’API prend en charge les comptes, les profils publics et leurs remarques
éphémères (24 h), les listes d’abonnés/abonnements, le fil, les joueurs, les
likes, commentaires, favoris, republications, archivage idempotent,
signalements, blocages, stories hébergées, équipes et compétitions créées par
un compte connecté.
Les modifications sans compte restent conservées localement. Les défis et
statistiques de jeu restent des démonstrations, faute de source de données de jeu
connectée. La création de compétitions nécessite un compte connecté, l’API et
l’application de la migration Neon.

## Notifications et messages

Les actions sociales et les invitations de comptes connectés créent des
notifications ciblées dans Neon; les notifications et messages sont récupérés
par polling. Sans connexion, ces actions et conversations restent locales à
l’appareil et ne sont pas livrées aux autres comptes. Les messages, leurs
notifications et la déduplication par identifiant client sont définis dans la
migration `006_direct_messages.sql`.

## Téléversement Cloudflare R2

Créez une clé API S3 pour le bucket `nexus`, puis renseignez
`R2_ENDPOINT`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID` et `R2_SECRET_ACCESS_KEY`
dans le fichier `.env` du serveur. L’endpoint S3 fourni par Cloudflare inclut
le bucket (`...r2.cloudflarestorage.com/nexus`) : utilisez uniquement la partie
avant `/nexus` comme `R2_ENDPOINT` et configurez le nom du bucket séparément.
Ne placez jamais les clés dans les variables Expo ni dans le code client.

Configurez l’accès public en lecture au bucket et renseignez son domaine public
(domaine personnalisé ou URL publique `r2.dev`) dans `R2_PUBLIC_BASE_URL`.
Pour le Web, ajoutez également une règle CORS au bucket autorisant l’origine de
l’application, la méthode `PUT` et l’en-tête `Content-Type`.
Les demandes d’envoi sont signées côté API pour le compte connecté; la taille
exacte est incluse dans la signature et R2 rejette donc les envois dépassant la
limite serveur de 50 Mo. Les fichiers sont envoyés directement dans
`users/<user-id>/` et Neon conserve leur URL publique.
La publication de vidéos exige un compte connecté et un bucket R2 configuré :
les URI locales temporaires (`blob:`, `file:`) ne constituent pas un stockage
durable et les anciennes vidéos locales expirées sont signalées comme indisponibles.

## Première version

- Navigation : Accueil, Vidéos, Explorer, Publier, Communauté, Plus et Profil
- Recherche de joueurs par rang et rôle, classement et défi communautaire
- Stories des joueurs suivis, avec expiration après 24 heures
- Contenus à la une avec photos et vidéos, sélection de couverture, lecteur et synchronisation Neon/R2 pour les comptes connectés (les vidéos nécessitent une connexion)
- Partage de moments, vidéos et builds, avec j’aime, commentaires, republications et favoris
- Suppression des publications par leur auteur, avec contrôle d’accès côté API
- Compétitions enregistrées dans Neon et affichées au compte organisateur, en attente de validation
- Paiement Wave et transmission des justificatifs non intégrés; aucun paiement n’est demandé dans l’application
- API Neon pour comptes, publications, compétitions, recherche de joueurs, équipes et modération