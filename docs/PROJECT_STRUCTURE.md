# Project structure

```text
subsave/
├── .github/                       # CI and Dependabot
├── .githooks/                     # Local pre-commit / pre-push checks
├── backend/
│   ├── src/main/java/com/subsave/
│   │   ├── config/                # Spring Security and CORS configuration
│   │   ├── controller/            # REST endpoints and current application facade
│   │   ├── exception/             # Consistent error responses
│   │   ├── notification/          # SMTP delivery
│   │   ├── security/              # JWT authentication and Origin validation
│   │   ├── util/                  # Billing and waste calculation rules
│   │   └── SubSaveApplication.java
│   ├── src/main/resources/
│   │   ├── db/migration/          # Versioned Flyway schema changes
│   │   └── application*.properties
│   ├── src/test/java/com/subsave/
│   │   ├── integration/          # Real PostgreSQL API workflows
│   │   ├── support/              # Local launcher and database-auth tests
│   │   └── util/                 # Financial rule tests
│   ├── Dockerfile
│   └── pom.xml
├── frontend/
│   ├── src/
│   │   ├── assets/               # Generated website illustration
│   │   ├── components/
│   │   │   ├── charts/           # Spending/category charts
│   │   │   ├── common/           # Buttons, dialogs, empty states, branding
│   │   │   ├── dashboard/        # Financial summary cards
│   │   │   └── layout/           # Sidebar, header, workspace shell
│   │   ├── constants/            # Catalog, categories, navigation, chart palette
│   │   ├── pages/                # Route-level screens
│   │   ├── services/             # Axios client, refresh handling, downloads
│   │   ├── styles/               # Application and responsive styles
│   │   ├── utils/                # Date/money formatting and chart aggregation
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── tests/                    # Browser workflows
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package*.json
├── docs/
│   ├── api/                      # Postman collection
│   ├── design/                   # Generated illustration prompt and provenance
│   ├── screenshots/              # Explicit demo screenshots
│   └── PROJECT_STRUCTURE.md
├── scripts/
│   ├── security/                 # Scanner, guard regression tests, hook installer
│   └── dev.sh                    # Start local frontend/backend/database
├── .env.example                  # Local configuration example; ignored by Git
├── compose.yaml
├── package.json                  # Project-level development/check commands
├── README.md
└── SECURITY.md
```

`.local/`, build outputs, dependencies, environment files, private imports, and test reports are intentionally excluded from publication. Organization does not change the persistence model: the current backend uses Spring JDBC; a full JPA/service/repository redesign is outside this cleanup.
