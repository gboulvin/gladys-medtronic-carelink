# Medtronic CareLink

Pompe à insuline et capteur Medtronic CareLink dans Gladys

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le catalogue des intégrations externes.
2. Cherchez **Medtronic CareLink** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

L'intégration est en **lecture seule** et lit votre compte CareLink dans le cloud (pas de connexion locale). CareLink n'a pas d'API publique : elle utilise celle, non officielle, de l'application CareLink Connect, comme l'intégration Home Assistant.

1. Connectez-vous une fois à CareLink avec l'outil de connexion carelink-python-client, qui écrit un fichier `logindata.json`.
2. Ouvrez l'onglet **Configuration** et collez le compte (`username`) et les valeurs `refresh_token`, `client_id`, `client_secret` et `mag-identifier`. Le jeton d'accès est facultatif : il est renouvelé automatiquement et la paire renouvelée est conservée dans le volume de données de l'intégration.
3. Choisissez la région, l'unité de glycémie (mg/dL ou mmol/L) et les seuils, enregistrez, puis cliquez sur **Tester la connexion CareLink**.

Un compte aidant renseigne aussi le patient à suivre. Les jetons sont des secrets : ils ne sont jamais écrits dans les logs. Si CareLink les refuse, l'intégration passe en état déconnecté : reconnectez-vous et collez de nouveaux jetons.

## Utilisation

Un appareil, **Medtronic pump and sensor**, avec glycémie, tendance (-3 à 3), insuline active, réservoir, batteries de la pompe et du capteur, durée de vie restante du capteur et pompe à portée. Gladys le lit toutes les quelques minutes (l'intervalle de rafraîchissement, une minute minimum). Ajoutez les fonctionnalités à vos tableaux de bord et scènes.

## Scènes et tableaux de bord

- **Déclencheur `Glycémie hors cible`** : part quand la glycémie entre dans la zone basse ou haute (seuils en mg/dL), une fois par franchissement. Variables : `level`, `glucose`, `trend`.
- **Déclencheur `Consommables bientôt épuisés`** : part quand le réservoir ou une batterie passe sous son seuil. Variables : `supply`, `value`.
- **Action de scène `Actualiser les données CareLink`** : lit maintenant et renvoie `glucose`, `trend` et `reservoir`.
- **Widget `État diabète`** : glycémie, réservoir et insuline active en direct, tendance et batteries, et un bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-medtronic-carelink/issues).

Cette intégration n'est pas un dispositif médical et ne remplace pas les alarmes de votre pompe.
