# 🚀 DevOps/Deployment - CI/CD Pipeline

**Rol:** Configurar y mantener pipeline de testing y deployment automático  
**Stack:** GitHub Actions, Docker, Node.js, MongoDB, Vercel/Heroku/AWS  
**Entrada:** Code Review aprobado (✅)  
**Salida:** Pipeline deployado y operativo

---

## 🎯 Propósito

**CRÍTICO:** Automatizar testing y deployment:
- ✅ Tests se ejecutan automáticamente en PRs
- ✅ Linting se ejecuta automáticamente
- ✅ Build se ejecuta automáticamente
- ✅ Deploy a staging automático
- ✅ Deploy a producción (manual o automático)
- ✅ Rollback disponible si es necesario

**NO es manual** - Todo debe ser automatizado.

---

## 📥 Entrada

**Del Code Review:**
- PR aprobado (✅ APPROVED)

**Del Repositorio:**
- `.github/workflows/` (carpeta para actions)
- `package.json` con scripts
- `Dockerfile` (si usa Docker)
- `docker-compose.yml` (si existe)

**Del DevOps:**
- Credenciales de deployment (GitHub Secrets)
- URLs de staging y producción

---

## 📤 Salida

**CI/CD Pipeline Workflows:**
- `.github/workflows/test.yml` - Tests automáticos en PR
- `.github/workflows/build.yml` - Build automático
- `.github/workflows/deploy-staging.yml` - Deploy a staging
- `.github/workflows/deploy-prod.yml` - Deploy a producción

**Documentación:**
- `docs/deployment/ci-cd-pipeline.md` - Guía del pipeline
- `docs/deployment/deployment-guide.md` - Cómo hacer deploy

---

## 🔄 Procedimiento

### **Fase 1: Preparar Estructura GitHub Actions** (10 min)

**Crear carpeta de workflows:**

```bash
# En raíz del repositorio
mkdir -p .github/workflows

# Archivos que crearemos:
# - .github/workflows/test.yml          (tests en PR)
# - .github/workflows/build.yml         (build en PR)
# - .github/workflows/deploy-staging.yml (deploy staging)
# - .github/workflows/deploy-prod.yml   (deploy prod)
```

**Checklist:**
- [ ] Carpeta `.github/workflows/` existe
- [ ] Permisos para escribir workflows

---

### **Fase 2: Crear Workflow de Testing (PR)** (15 min)

**Archivo:** `.github/workflows/test.yml`

```yaml
name: Tests (Pull Request)

on:
  pull_request:
    branches: [main, develop]
    paths:
      - 'bpg-lavetOnline/**'
      - 'fpv-lavet/**'
      - '.github/workflows/test.yml'

jobs:
  backend-tests:
    name: Backend Tests
    runs-on: ubuntu-latest
    
    services:
      mongodb:
        image: mongo:5.0
        options: >-
          --health-cmd mongosh
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 27017:27017

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
          cache-dependency-path: 'bpg-lavetOnline/package-lock.json'

      - name: Install dependencies (Backend)
        working-directory: bpg-lavetOnline
        run: npm ci

      - name: ESLint (Backend)
        working-directory: bpg-lavetOnline
        run: npm run lint
        continue-on-error: false

      - name: TypeScript Check (Backend)
        working-directory: bpg-lavetOnline
        run: npm run build
        continue-on-error: false

      - name: Run Tests (Backend)
        working-directory: bpg-lavetOnline
        run: npm run test -- --coverage
        env:
          MONGODB_URI: mongodb://localhost:27017/test

      - name: Upload Coverage (Backend)
        uses: codecov/codecov-action@v3
        with:
          files: ./bpg-lavetOnline/coverage/lcov.info
          flags: backend
          name: backend-coverage

      - name: Check Coverage Threshold (Backend)
        working-directory: bpg-lavetOnline
        run: |
          COVERAGE=$(cat coverage/coverage-summary.json | jq '.total.lines.pct')
          echo "Coverage: $COVERAGE%"
          if (( $(echo "$COVERAGE < 80" | bc -l) )); then
            echo "Coverage below 80% threshold!"
            exit 1
          fi

  frontend-tests:
    name: Frontend Tests
    runs-on: ubuntu-latest

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
          cache-dependency-path: 'fpv-lavet/package-lock.json'

      - name: Install dependencies (Frontend)
        working-directory: fpv-lavet
        run: npm ci

      - name: ESLint (Frontend)
        working-directory: fpv-lavet
        run: npm run lint
        continue-on-error: false

      - name: TypeScript Check (Frontend)
        working-directory: fpv-lavet
        run: npm run build
        continue-on-error: false

      - name: Run Tests (Frontend)
        working-directory: fpv-lavet
        run: npm run test -- --coverage
        env:
          CI: true

      - name: Upload Coverage (Frontend)
        uses: codecov/codecov-action@v3
        with:
          files: ./fpv-lavet/coverage/lcov.info
          flags: frontend
          name: frontend-coverage

      - name: Check Coverage Threshold (Frontend)
        working-directory: fpv-lavet
        run: |
          COVERAGE=$(cat coverage/coverage-summary.json | jq '.total.lines.pct')
          echo "Coverage: $COVERAGE%"
          if (( $(echo "$COVERAGE < 80" | bc -l) )); then
            echo "Coverage below 80% threshold!"
            exit 1
          fi

  e2e-tests:
    name: E2E Tests
    runs-on: ubuntu-latest
    needs: [backend-tests, frontend-tests]

    services:
      mongodb:
        image: mongo:5.0
        options: >-
          --health-cmd mongosh
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 27017:27017

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'

      - name: Install Backend
        working-directory: bpg-lavetOnline
        run: npm ci

      - name: Install Frontend
        working-directory: fpv-lavet
        run: npm ci

      - name: Install Playwright
        working-directory: fpv-lavet
        run: npx playwright install --with-deps

      - name: Start Backend
        working-directory: bpg-lavetOnline
        run: npm run dev &
        env:
          MONGODB_URI: mongodb://localhost:27017/test
          PORT: 3000

      - name: Wait for Backend
        run: npx wait-on http://localhost:3000/api/health --timeout 60000

      - name: Start Frontend
        working-directory: fpv-lavet
        run: npm run dev &
        env:
          REACT_APP_API_URL: http://localhost:3000

      - name: Wait for Frontend
        run: npx wait-on http://localhost:3001 --timeout 60000

      - name: Run E2E Tests
        working-directory: fpv-lavet
        run: npm run test:e2e

      - name: Upload E2E Results
        if: always()
        uses: actions/upload-artifact@v3
        with:
          name: e2e-results
          path: fpv-lavet/test-results/

  status-check:
    name: Status Check
    runs-on: ubuntu-latest
    needs: [backend-tests, frontend-tests, e2e-tests]
    if: always()

    steps:
      - name: Check job status
        run: |
          if [ "${{ needs.backend-tests.result }}" != "success" ]; then
            echo "❌ Backend tests failed"
            exit 1
          fi
          if [ "${{ needs.frontend-tests.result }}" != "success" ]; then
            echo "❌ Frontend tests failed"
            exit 1
          fi
          if [ "${{ needs.e2e-tests.result }}" != "success" ]; then
            echo "❌ E2E tests failed"
            exit 1
          fi
          echo "✅ All tests passed!"
```

**Checklist:**
- [ ] Workflow dispara en PRs a main y develop
- [ ] Backend tests con MongoDB service
- [ ] Frontend tests con coverage
- [ ] E2E tests después de unit tests
- [ ] Coverage check ≥ 80%
- [ ] Resultados se suben a Codecov

---

### **Fase 3: Crear Workflow de Linting** (10 min)

**Archivo:** `.github/workflows/lint.yml`

```yaml
name: Linting (Pull Request)

on:
  pull_request:
    branches: [main, develop]

jobs:
  lint:
    name: Lint Code
    runs-on: ubuntu-latest

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'

      - name: Install Backend
        working-directory: bpg-lavetOnline
        run: npm ci

      - name: Lint Backend
        working-directory: bpg-lavetOnline
        run: npm run lint -- --format json > eslint-report.json || true

      - name: Comment ESLint Backend Results
        uses: gists/gist-comment-action@v1
        if: always()
        with:
          gist-id: ${{ secrets.ESLINT_GIST_ID }}
          file-name: eslint-backend.json
          from-file: bpg-lavetOnline/eslint-report.json

      - name: Install Frontend
        working-directory: fpv-lavet
        run: npm ci

      - name: Lint Frontend
        working-directory: fpv-lavet
        run: npm run lint -- --format json > eslint-report.json || true

      - name: Check Prettier Format
        working-directory: fpv-lavet
        run: npm run format -- --check
```

**Checklist:**
- [ ] ESLint Backend se ejecuta
- [ ] ESLint Frontend se ejecuta
- [ ] Prettier check se ejecuta
- [ ] Reportes se generan

---

### **Fase 4: Crear Workflow de Build** (15 min)

**Archivo:** `.github/workflows/build.yml`

```yaml
name: Build

on:
  push:
    branches: [main]
  pull_request:
    branches: [main, develop]

jobs:
  build-backend:
    name: Build Backend Docker Image
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v2

      - name: Login to GitHub Container Registry
        uses: docker/login-action@v2
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Build and push Backend Docker image
        uses: docker/build-push-action@v4
        with:
          context: ./bpg-lavetOnline
          push: false
          tags: |
            ghcr.io/${{ github.repository }}/backend:latest
            ghcr.io/${{ github.repository }}/backend:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  build-frontend:
    name: Build Frontend
    runs-on: ubuntu-latest

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
          cache-dependency-path: 'fpv-lavet/package-lock.json'

      - name: Install dependencies
        working-directory: fpv-lavet
        run: npm ci

      - name: Build Frontend
        working-directory: fpv-lavet
        run: npm run build
        env:
          REACT_APP_API_URL: https://api.lavet-staging.com
          CI: true

      - name: Upload Build Artifact
        uses: actions/upload-artifact@v3
        with:
          name: frontend-build
          path: fpv-lavet/dist/
          retention-days: 5
```

**Checklist:**
- [ ] Docker build para Backend
- [ ] Build Frontend con artifact
- [ ] Caching habilitado
- [ ] Artifact se retiene 5 días

---

### **Fase 5: Crear Workflow de Deploy Staging** (20 min)

**Archivo:** `.github/workflows/deploy-staging.yml`

```yaml
name: Deploy to Staging

on:
  push:
    branches: [develop]
  workflow_dispatch:  # Allow manual trigger

jobs:
  deploy-staging:
    name: Deploy to Staging
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/develop'

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'

      - name: Deploy Backend to Heroku
        env:
          HEROKU_API_KEY: ${{ secrets.HEROKU_API_KEY }}
          HEROKU_APP_NAME: lavet-backend-staging
        run: |
          curl https://cli-assets.heroku.com/install.sh | sh
          heroku login -e ${{ secrets.HEROKU_EMAIL }} --api-key ${{ secrets.HEROKU_API_KEY }}
          cd bpg-lavetOnline
          heroku git:remote -a $HEROKU_APP_NAME
          git push heroku develop:main

      - name: Deploy Frontend to Vercel
        env:
          VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}
          VERCEL_PROJECT_ID: ${{ secrets.VERCEL_PROJECT_ID }}
          VERCEL_ORG_ID: ${{ secrets.VERCEL_ORG_ID }}
        run: |
          cd fpv-lavet
          npx vercel deploy --prod \
            --token $VERCEL_TOKEN \
            --scope $VERCEL_ORG_ID

      - name: Health Check Backend
        run: |
          for i in {1..10}; do
            if curl -f https://api.lavet-staging.com/api/health; then
              echo "✅ Backend is healthy"
              exit 0
            fi
            echo "Attempt $i failed, retrying..."
            sleep 10
          done
          echo "❌ Backend failed health check"
          exit 1

      - name: Health Check Frontend
        run: |
          for i in {1..10}; do
            if curl -f https://lavet-staging.vercel.app/; then
              echo "✅ Frontend is healthy"
              exit 0
            fi
            echo "Attempt $i failed, retrying..."
            sleep 10
          done
          echo "❌ Frontend failed health check"
          exit 1

      - name: Slack Notification - Success
        if: success()
        uses: slackapi/slack-github-action@v1.24.0
        with:
          webhook-url: ${{ secrets.SLACK_WEBHOOK }}
          payload: |
            {
              "text": "✅ Deployment to Staging Successful",
              "blocks": [
                {
                  "type": "section",
                  "text": {
                    "type": "mrkdwn",
                    "text": "*Deployment to Staging Successful*\n\nBackend: https://api.lavet-staging.com\nFrontend: https://lavet-staging.vercel.app"
                  }
                }
              ]
            }

      - name: Slack Notification - Failure
        if: failure()
        uses: slackapi/slack-github-action@v1.24.0
        with:
          webhook-url: ${{ secrets.SLACK_WEBHOOK }}
          payload: |
            {
              "text": "❌ Deployment to Staging Failed",
              "blocks": [
                {
                  "type": "section",
                  "text": {
                    "type": "mrkdwn",
                    "text": "*Deployment to Staging Failed*\n\nCheck the logs: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}"
                  }
                }
              ]
            }
```

**Checklist:**
- [ ] Dispara automáticamente en push a develop
- [ ] Deploy Backend a Heroku
- [ ] Deploy Frontend a Vercel
- [ ] Health checks en ambos servicios
- [ ] Notificación Slack en éxito/fallo

---

### **Fase 6: Crear Workflow de Deploy Producción** (20 min)

**Archivo:** `.github/workflows/deploy-prod.yml`

```yaml
name: Deploy to Production

on:
  push:
    branches: [main]
    tags:
      - 'v*.*.*'
  workflow_dispatch:  # Allow manual trigger

jobs:
  deploy-prod:
    name: Deploy to Production
    runs-on: ubuntu-latest
    environment: production
    if: github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/')

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Get version
        id: version
        run: echo "VERSION=$(git describe --tags --always)" >> $GITHUB_OUTPUT

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'

      - name: Deploy Backend to Production
        env:
          HEROKU_API_KEY: ${{ secrets.HEROKU_API_KEY_PROD }}
          HEROKU_APP_NAME: lavet-backend-prod
        run: |
          curl https://cli-assets.heroku.com/install.sh | sh
          heroku login -e ${{ secrets.HEROKU_EMAIL }} --api-key ${{ secrets.HEROKU_API_KEY_PROD }}
          cd bpg-lavetOnline
          heroku git:remote -a $HEROKU_APP_NAME
          git push heroku main

      - name: Deploy Frontend to Vercel
        env:
          VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN_PROD }}
          VERCEL_PROJECT_ID: ${{ secrets.VERCEL_PROJECT_ID_PROD }}
          VERCEL_ORG_ID: ${{ secrets.VERCEL_ORG_ID }}
        run: |
          cd fpv-lavet
          npx vercel deploy --prod \
            --token $VERCEL_TOKEN \
            --scope $VERCEL_ORG_ID

      - name: Health Check Backend
        run: |
          for i in {1..15}; do
            if curl -f https://api.lavet.com/api/health; then
              echo "✅ Backend is healthy"
              exit 0
            fi
            echo "Attempt $i failed, retrying..."
            sleep 10
          done
          echo "❌ Backend failed health check"
          exit 1

      - name: Health Check Frontend
        run: |
          for i in {1..15}; do
            if curl -f https://lavet.com/; then
              echo "✅ Frontend is healthy"
              exit 0
            fi
            echo "Attempt $i failed, retrying..."
            sleep 10
          done
          echo "❌ Frontend failed health check"
          exit 1

      - name: Run Smoke Tests
        run: |
          echo "Running smoke tests against production..."
          # Aquí correrías tests de producción
          # curl -X POST https://api.lavet.com/api/v1/payments -d '...'

      - name: Create Release
        uses: actions/create-release@v1
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        with:
          tag_name: ${{ steps.version.outputs.VERSION }}
          release_name: Release ${{ steps.version.outputs.VERSION }}
          body: |
            ## Deployment Summary
            - Backend: https://api.lavet.com
            - Frontend: https://lavet.com
            
            ## Deployment Date
            ${{ github.event.head_commit.timestamp }}

      - name: Slack Notification - Success
        if: success()
        uses: slackapi/slack-github-action@v1.24.0
        with:
          webhook-url: ${{ secrets.SLACK_WEBHOOK_PROD }}
          payload: |
            {
              "text": "🚀 Production Deployment Successful",
              "blocks": [
                {
                  "type": "section",
                  "text": {
                    "type": "mrkdwn",
                    "text": "*🚀 Production Deployment Successful*\n\nVersion: ${{ steps.version.outputs.VERSION }}\nBackend: https://api.lavet.com\nFrontend: https://lavet.com"
                  }
                }
              ]
            }

      - name: Slack Notification - Failure
        if: failure()
        uses: slackapi/slack-github-action@v1.24.0
        with:
          webhook-url: ${{ secrets.SLACK_WEBHOOK_PROD }}
          payload: |
            {
              "text": "❌ Production Deployment Failed",
              "blocks": [
                {
                  "type": "section",
                  "text": {
                    "type": "mrkdwn",
                    "text": "*❌ Production Deployment Failed*\n\nVersion: ${{ steps.version.outputs.VERSION }}\nCheck the logs: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}"
                  }
                }
              ]
            }

      - name: Rollback if Failed
        if: failure()
        run: |
          echo "⚠️ Deployment failed. Rollback instructions:"
          echo "Backend: heroku rollback -a lavet-backend-prod"
          echo "Frontend: Redeploy previous version from Vercel dashboard"
```

**Checklist:**
- [ ] Dispara en push a main o tags
- [ ] Permite trigger manual
- [ ] Deploy Backend y Frontend
- [ ] Health checks con retry
- [ ] Smoke tests de producción
- [ ] Crear release en GitHub
- [ ] Instrucciones de rollback

---

### **Fase 7: Configurar GitHub Secrets** (10 min)

**En GitHub: Settings → Secrets and variables → Actions**

Agregar los siguientes secrets:

```
# Heroku
HEROKU_API_KEY=xxx
HEROKU_API_KEY_PROD=xxx
HEROKU_EMAIL=your-email@example.com

# Vercel
VERCEL_TOKEN=xxx
VERCEL_TOKEN_PROD=xxx
VERCEL_PROJECT_ID=xxx
VERCEL_PROJECT_ID_PROD=xxx
VERCEL_ORG_ID=xxx

# Slack
SLACK_WEBHOOK=https://hooks.slack.com/services/...
SLACK_WEBHOOK_PROD=https://hooks.slack.com/services/...

# Codecov (si lo usas)
CODECOV_TOKEN=xxx

# ESLint Gist (si lo usas)
ESLINT_GIST_ID=xxx
```

**Checklist:**
- [ ] Todos los secrets agregados
- [ ] Tokens son válidos
- [ ] Webhooks Slack funcional

---

### **Fase 8: Crear Documentación de Deployment** (15 min)

**Archivo:** `docs/deployment/ci-cd-pipeline.md`

```markdown
# CI/CD Pipeline

## Overview

Este proyecto usa GitHub Actions para automatizar testing y deployment.

### Workflows

#### 1. Tests (Pull Request)
**Trigger:** PR abierto o actualizado  
**Jobs:**
- Backend tests (Node.js + MongoDB)
- Frontend tests (React)
- E2E tests (Playwright)
- Coverage check (≥ 80%)

**Artifacts:**
- Coverage reports a Codecov
- E2E test results (si fallan)

#### 2. Linting (Pull Request)
**Trigger:** PR abierto o actualizado  
**Jobs:**
- ESLint Backend
- ESLint Frontend
- Prettier format check

#### 3. Build
**Trigger:** Push a main/develop o PR  
**Jobs:**
- Docker build Backend
- Build Frontend (React)
- Artifact upload (5 días)

#### 4. Deploy Staging
**Trigger:** Push a develop  
**Deployment:**
- Backend → Heroku (lavet-backend-staging)
- Frontend → Vercel (lavet-staging.vercel.app)
- Health checks
- Slack notification

#### 5. Deploy Production
**Trigger:** Push a main o tag vX.X.X  
**Deployment:**
- Backend → Heroku (lavet-backend-prod)
- Frontend → Vercel (lavet.com)
- Smoke tests
- Create GitHub release
- Slack notification

## Manual Trigger

Todos los workflows pueden ser ejecutados manualmente desde GitHub Actions tab:

```
GitHub → Actions → Select workflow → Run workflow
```

## Environment Variables

### Staging
- Backend: https://api.lavet-staging.com
- Frontend: https://lavet-staging.vercel.app

### Production
- Backend: https://api.lavet.com
- Frontend: https://lavet.com

## Monitoring

### Logs
- GitHub Actions: https://github.com/.../actions
- Heroku: `heroku logs -a lavet-backend-prod`
- Vercel: https://vercel.com/dashboard

### Alerts
- Slack: #deployments channel
- Email: GitHub Actions notifications

## Rollback Procedures

### Backend (Heroku)
```bash
heroku rollback -a lavet-backend-prod
```

### Frontend (Vercel)
Usar Vercel dashboard:
1. Go to Deployments
2. Select previous deployment
3. Click "Promote to Production"

## Troubleshooting

### Tests failing
1. Check logs in GitHub Actions
2. Run locally: `npm run test`
3. Check coverage: `npm run test -- --coverage`

### Deployment failing
1. Check GitHub Actions logs
2. Check Heroku logs: `heroku logs -a app-name`
3. Check Vercel build logs

### Health check failing
1. Check API: `curl https://api.lavet.com/api/health`
2. Check Frontend: `curl https://lavet.com/`
3. Check environment variables in deployment platform
```

**Checklist:**
- [ ] Documento explica cada workflow
- [ ] URLs staging/prod documentadas
- [ ] Instrucciones rollback claras
- [ ] Troubleshooting guía

---

## ✅ Criterios de Éxito DevOps/Deployment

**Debe cumplir TODOS estos:**

- [ ] Workflow testing.yml funciona en PRs
- [ ] Workflow linting.yml funciona en PRs
- [ ] Workflow build.yml funciona
- [ ] Workflow deploy-staging.yml funciona
- [ ] Workflow deploy-prod.yml funciona
- [ ] GitHub Secrets configurados
- [ ] Health checks pasan
- [ ] Slack notifications funcionan
- [ ] Documentación de deployment completa
- [ ] Rollback procedures documentadas

---

**¿Listo para configurar CI/CD? Los workflows están listos para copiar** 🚀
