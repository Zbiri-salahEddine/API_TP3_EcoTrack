# Projet API — EcoTrack

Date : 20 novembre 2025

## Résumé

Ce dépôt contient le projet EcoTrack : une API REST développée avec FastAPI pour le
suivi d’indicateurs environnementaux locaux (qualité de l’air, émissions CO2 estimées,
consommation énergétique, collecte des déchets). Le projet couvre routage, validation
Pydantic, authentification JWT, contrôle d’accès par rôle, ORM (SQLAlchemy), tests,
ingestion de données externes et bonnes pratiques d’ingénierie.

## Objectifs pédagogiques

- Concevoir et implémenter une API REST maintenable et testée avec FastAPI.
- Implémenter l’authentification par JWT et la gestion des rôles (`user`, `admin`).
- Mettre en place un script d’ingestion de données externes.
- Utiliser un ORM (SQLAlchemy) et gérer les migrations (Alembic).
- Exposer des endpoints de consultation, de recherche filtrée et de statistiques.

## Thématique

Suivi d’indicateurs environnementaux par zone (ville / code postal / zone géographique),
avec séries temporelles et endpoints pour analyses et visualisations.

## Sources de données (exemples)

- OpenAQ — qualité de l’air (API REST)
- Open-Meteo — météo historique
- Datasets ADEME / data.gouv — consommation / déchets (CSV ou API)
- Fichiers CSV open-data (import via endpoint d’upload ou script d’ingestion)

## Fonctionnalités

Authentification & sécurité

- Inscription publique et endpoint de connexion (génération de JWT).
- Rôles : `user` (lecture), `admin` (CRUD complet).
- Protection des routes via dépendances FastAPI.

Gestion des utilisateurs

- CRUD complet pour les utilisateurs (admin) : liste paginée, activation/désactivation,
  modification des rôles.

Entités principales

- Indicateur : `id, source, type, value, unit, timestamp, zone_id, extra_data`
- Zone : `id, name, postal_code, latitude, longitude`
- Source : `id, name, url, description`

Recherche, filtres et pagination

- Filtrage par plage de dates, zone, type d’indicateur.
- Pagination : `skip`, `limit`.

Statistiques et agrégations

- Endpoints pour moyennes et tendances (daily/weekly/monthly), prêts pour un frontend
  (JSON structuré : labels + series).

## Tests et qualité

- Tests d’intégration (pytest) couvrant : création d’utilisateur, login, création d’indicateur,
  récupération filtrée, statistiques, protection des routes.

## Front-end

- Page principale en `frontend/` (HTML/CSS/JS) pour visualiser, filtrer et administrer.
- Formulaires pour l’authentification et la création d’éléments.

## Livrables

1. Dépôt Git avec code API, scripts d’ingestion, tests et README.
2. Documentation des sources de données (URLs, formats, limites).
3. Script d’initialisation pour remplir la BDD avec un jeu de test (`app/scripts/ingestion.py`).
4. Mini-dashboard (page HTML/JS) consommant l’API (`frontend/index.html`).

## Installation et démarrage

Prérequis : Python 3.8+

1. Cloner le dépôt

   git clone <repo-url>
   cd API_TP3_EcoTrack

2. Créer un environnement virtuel et installer les dépendances

   python -m venv venv

   # Windows

   venv\\Scripts\\activate

   # Linux / Mac

   # source venv/bin/activate

   pip install -r requirements.txt

3. Configuration

Créer un fichier `.env` à la racine (exemple) :

```
DATABASE_URL=sqlite:///./ecotrack.db
SECRET_KEY=changez_moi_pour_la_prod
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

4. Initialiser la base et ingérer des données de test

   python -c "from app.scripts.ingestion import run_ingestion; run_ingestion()"

   (ou lancer `python app/scripts/ingestion.py` directement)

5. Lancer l’API

   python -m uvicorn app.main:app --reload

6. Accéder

- Frontend : http://localhost:8000/
- Swagger (OpenAPI) : http://localhost:8000/docs
- Health : http://localhost:8000/health

## API — endpoints clés

Authentication

- POST `/auth/register` — enregistrer un nouvel utilisateur
  Payload: `{ "email": "...", "password": "...", "role": "user" }`

- POST `/auth/login` — authentifier et obtenir un JWT
  Payload: `{ "email": "...", "password": "..." }`

Users (admin only)

- GET `/users/?skip=0&limit=10`
- GET `/users/{id}`
- PUT `/users/{id}`
- DELETE `/users/{id}`

Indicators

- GET `/indicators/` — filtres: `skip`, `limit`, `type`, `zone_id`, `from_date`, `to_date`
- POST `/indicators/` — (admin) créer un indicateur
- GET `/indicators/{id}`
- PUT `/indicators/{id}` — (admin) mettre à jour
- DELETE `/indicators/{id}` — (admin) supprimer

Statistics

- GET `/stats/averages?type=air_quality&zone_id=...&from_date=...&to_date=...`
- GET `/stats/trend?type=co2&period=monthly&zone_id=...`

## Tests

Lancer la suite de tests :

```
pytest -q
```

Ou pour un fichier spécifique :

```
pytest test/test_api.py -q
```

## Notes et recommandations

- Le script d’ingestion (`app/scripts/ingestion.py`) propose plusieurs sources et
  permet de pré-remplir la base pour le développement.
- Pour la production, utiliser PostgreSQL, configurer HTTPS, surveiller les logs
  et protéger la clé secrète.

## Contact

Auteur : salah eddine zbiri
Project: EcoTrack
