---
name: direction-visuelle-projet
description: Définit et applique la direction visuelle de Sama Anime, un lecteur d’animés Next.js/React/TypeScript alimenté par Jikan. À utiliser pour créer ou modifier des interfaces, composants, styles et parcours visuels du produit.
---

# Direction visuelle — Sama Anime

## Objectif

Concevoir une interface de découverte d’animés sombre, immersive et facile à parcourir, qui reste lisible et utilisable sur mobile comme sur ordinateur. Le produit comprend l’accueil (tendances et recherche), les résultats avec filtres par genre, les fiches d’animés et les favoris enregistrés localement.

## Références et interprétation

- **Flowbite** : s’inspirer de ses conventions de composants Tailwind — hiérarchie claire, espacements réguliers, états interactifs explicites, formulaires accessibles, navigation et cartes cohérentes. Adapter les composants au produit plutôt que reprendre un thème ou une page à l’identique.
- **Anime Sama** et **FR Anime** : prendre comme références de contexte pour une expérience de consultation d’animés francophone, centrée sur la découverte, les visuels de séries et l’accès rapide au contenu. N’en copier ni le logo, ni les assets, ni l’identité exacte, ni les mises en page.
- Créer une identité propre à **Sama Anime**. Privilégier une esthétique éditoriale et soignée plutôt qu’un assemblage de panneaux génériques.

## Principes visuels

- **Sombre par défaut** : fond bleu-noir ou anthracite, surfaces légèrement différenciées et texte à contraste élevé. Réserver les tons accentués aux actions et informations importantes.
- **Accent maîtrisé** : choisir une couleur d’accent cohérente avec l’identité déjà présente dans le projet. Ne pas introduire plusieurs couleurs concurrentes ; utiliser les couleurs sémantiques uniquement pour succès, avertissement et erreur.
- **Visuels d’abord** : les affiches et images d’anime sont le point focal des listes. Les cadrer proprement, conserver leurs proportions, fournir un état de chargement et un remplacement visuel en cas d’image indisponible.
- **Hiérarchie nette** : titres identifiables, synopsis facile à lire, scores et métadonnées secondaires mais repérables. Éviter les petits textes pâles et les blocs denses.
- **Rythme et cohérence** : utiliser une échelle d’espacement régulière, des rayons et des bordures cohérents, et des états homogènes pour boutons, champs, liens et cartes.
- **Animation discrète** : limiter les transitions à des retours utiles (survol, focus, ouverture). Respecter `prefers-reduced-motion`.

## Traduction dans les écrans du produit

- **Accueil** : mettre la recherche au premier plan, puis présenter les tendances dans des rangées ou grilles d’affiches avec titre, année ou saison et score si disponible.
- **Résultats** : garder les filtres par genre accessibles et compréhensibles, sans masquer les résultats. Sur petit écran, permettre aux filtres de s’ouvrir dans un panneau adapté au tactile.
- **Fiche d’anime** : établir une hiérarchie entre titre, visuel, synopsis et métadonnées (score, genres, statut). Distinguer clairement les actions principales, notamment favoris et bande-annonce lorsqu’elle est disponible.
- **Favoris** : réutiliser les mêmes cartes que dans les résultats et afficher un état vide explicite avec une invitation à découvrir des animés.
- **États de données** : prévoir chargement, erreur, absence de résultats et données facultatives manquantes ; ne pas afficher de contenu factice comme s’il venait de Jikan.

## Règles d’implémentation
w
- Examiner les composants, styles, tokens et conventions déjà présents avant d’ajouter une nouvelle solution. Réutiliser les composants et la configuration Tailwind du projet.
- Préférer des composants React réutilisables et typés, avec des classes lisibles et cohérentes avec l’existant. Ne pas ajouter de dépendance visuelle si les outils déjà installés suffisent.
- Employer des éléments HTML sémantiques, des libellés accessibles, un focus clavier visible et des zones tactiles confortables. Ne jamais communiquer une information par la couleur seule.
- Vérifier les vues mobile et bureau, les états au survol et au focus, les textes longs, les images manquantes et la navigation au clavier.
- Préserver le comportement existant et la source des données. La compétence traite de présentation et d’expérience utilisateur ; elle ne doit pas inventer de fonctionnalités ni modifier l’intégration Jikan ou le stockage local sans demande explicite.