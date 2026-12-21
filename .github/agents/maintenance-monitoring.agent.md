# 📊 Maintenance & Monitoring - Post-Deployment

**Rol:** Monitorear sistema en producción y mantenerlo saludable  
**Stack:** Datadog/New Relic, Sentry, LogRocket, Slack  
**Entrada:** Pipeline deployado (✅)  
**Salida:** Sistema monitoreado y alertas funcionando

---

## 🎯 Propósito

**CRÍTICO:** Mantener el sistema saludable después del deploy:
- ✅ Monitoreo de performance (latencia, throughput)
- ✅ Monitoreo de errores (crashes, exceptions)
- ✅ Monitoreo de BD (queries lentas, storage)
- ✅ Alertas en tiempo real (Slack, PagerDuty)
- ✅ Logs centralizados (debugging)
- ✅ Security monitoring (accesos, vulnerabilidades)
- ✅ Incident response plan
- ✅ Updates y patches de seguridad

**NO es opcional** - Production debe estar monitoreado 24/7.

---

## 📥 Entrada

**Del DevOps:**
- Pipeline deployado (✅)
- Aplicaciones en producción
- URLs de staging/prod

**Del Repositorio:**
- Code (Backend + Frontend)
- Configuration files

**Del Equipo:**
- Contactos para alertas
- SLA (Service Level Agreement)
- Horarios de guardia

---

## 📤 Salida

**Monitoring Setup:**
- Dashboard en Datadog/New Relic
- Error tracking en Sentry
- Log aggregation
- Alert rules configuradas
- Incident response playbook

**Documentación:**
- `docs/operations/monitoring.md` - Guía de monitoreo
- `docs/operations/incident-response.md` - Procedimientos
- `docs/operations/runbook.md` - Troubleshooting

---

## 🔄 Procedimiento

### **Fase 1: Configurar Monitoreo de Performance** (20 min)

**Backend Performance Monitoring (Datadog/New Relic):**

**1. Instalar APM Agent:**

```bash
# Backend - Instalar New Relic agent
cd bpg-lavetOnline
npm install newrelic

# Crear newrelic.js
cat > newrelic.js << 'EOF'
exports.config = {
  app_name: ['lavet-backend'],
  license_key: process.env.NEW_RELIC_LICENSE_KEY,
  logging: {
    level: 'info'
  },
  error_collector: {
    enabled: true,
  },
  transaction_tracer: {
    enabled: true,
  },
  slow_sql: {
    enabled: true,
    threshold: 500  // 500ms
  }
};
EOF
```

**2. Importar en main.ts (PRIMERA línea):**

```typescript
// src/main.ts
import 'newrelic';  // ← PRIMERA línea, antes de todo

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

// ... resto del código
```

**3. Métricas a monitorear:**

```
✅ Response Time (p50, p95, p99)
  - POST /api/v1/payments → target: < 500ms (p95)
  - GET /api/v1/payments/validate-discount → target: < 200ms

✅ Throughput (requests/sec)
  - Baseline: XX requests/sec
  - Alert si < 50% baseline

✅ Error Rate
  - Target: < 0.1% (1 error per 1000 requests)
  - Alert si > 1%

✅ DB Queries
  - Slow query threshold: 500ms
  - Connection pool usage: < 80%

✅ Memory Usage
  - Alert si > 80% heap used

✅ CPU Usage
  - Alert si > 80% sustained
```

**Frontend Performance Monitoring (LogRocket/Sentry):**

```typescript
// frontend/src/main.tsx
import * as Sentry from "@sentry/react";
import LogRocket from 'logrocket';

// Initialize Sentry
Sentry.init({
  dsn: process.env.REACT_APP_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,  // 10% de transactions
  replaysSessionSampleRate: 0.1,  // 10% de sessions
});

// Initialize LogRocket
LogRocket.init(process.env.REACT_APP_LOGROCKET_ID);

// Connect LogRocket to Sentry
LogRocket.getSessionURL(sessionURL => {
  Sentry.captureMessage(
    'LogRocket session',
    {
      level: 'info',
      contexts: {
        react: {
          session_url: sessionURL
        }
      }
    }
  );
});
```

**Checklist:**
- [ ] APM agent instalado en Backend
- [ ] APM agent inicializado (primera línea)
- [ ] Sentry configurado en Frontend
- [ ] LogRocket configurado
- [ ] Métricas clave identificadas

---

### **Fase 2: Configurar Error Tracking** (15 min)

**Sentry Backend (Error Tracking):**

```typescript
// backend/src/main.ts
import * as Sentry from "@sentry/node";
import { ProfilingIntegration } from "@sentry/profiling-node";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  integrations: [
    new Sentry.Integrations.Http({ tracing: true }),
    new Sentry.Integrations.OnUncaughtException(),
    new Sentry.Integrations.OnUnhandledRejection(),
    new ProfilingIntegration(),
  ],
  tracesSampleRate: 0.1,
  profilesSampleRate: 0.1,
  environment: process.env.NODE_ENV,
});

const app = await NestFactory.create(AppModule);

// Sentry middleware
app.use(Sentry.Handlers.requestHandler());
app.use(Sentry.Handlers.errorHandler());

// Error handler
app.useGlobalFilters(new SentryExceptionFilter());

await app.listen(3000);
```

**Error Handling Global:**

```typescript
// backend/src/filters/sentry-exception.filter.ts
import { Catch, ArgumentsHost, HttpException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import * as Sentry from "@sentry/node";

@Catch()
export class SentryExceptionFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    if (exception instanceof HttpException) {
      // Don't report expected errors (400, 404, etc)
      if (exception.getStatus() < 500) {
        return super.catch(exception, host);
      }
    }

    // Report to Sentry
    Sentry.captureException(exception);

    // Also call default handler
    super.catch(exception, host);
  }
}
```

**Categorizar errores:**

```typescript
// Errores esperados (NO alertar)
// - ValidationError (400)
// - NotFound (404)
// - BadRequest (400)

// Errores críticos (ALERTAR INMEDIATAMENTE)
// - Database connection failed
// - Payment processing failed
// - Unexpected crashes

// Configurar en Sentry:
// 1. Go to Sentry dashboard
// 2. Settings → Alerts → Create Alert Rule
// 3. When: Error rate > 5% OR error count > 10/min
// 4. Then: Notify Slack channel
```

**Checklist:**
- [ ] Sentry DSN configurado en env vars
- [ ] Error handler global implementado
- [ ] Errores esperados se filtran
- [ ] Errores críticos se reportan

---

### **Fase 3: Configurar Logs Centralizados** (15 min)

**Datadog Log Aggregation:**

```bash
# Backend - Instalar Datadog agent
cd bpg-lavetOnline
npm install @datadog/browser-logs @datadog/browser-rum

# Crear logger customizado
```

```typescript
// backend/src/common/logger.service.ts
import { Injectable, Logger } from '@nestjs/common';
import * as dd from '@datadog/browser-logs';

@Injectable()
export class LoggerService extends Logger {
  constructor() {
    super();
    
    // Initialize Datadog logger
    dd.init({
      applicationId: process.env.DATADOG_APP_ID,
      clientToken: process.env.DATADOG_CLIENT_TOKEN,
      site: 'datadoghq.com',
      service: 'lavet-backend',
      env: process.env.NODE_ENV,
      version: process.env.APP_VERSION,
      forwardErrorsToLogs: true,
    });
  }

  log(message: string, context?: string, metadata?: any) {
    super.log(message, context);
    dd.logger.info(message, { context, ...metadata });
  }

  error(message: string, trace?: string, context?: string, metadata?: any) {
    super.error(message, trace, context);
    dd.logger.error(message, { trace, context, ...metadata });
  }

  warn(message: string, context?: string, metadata?: any) {
    super.warn(message, context);
    dd.logger.warn(message, { context, ...metadata });
  }

  debug(message: string, context?: string, metadata?: any) {
    super.debug(message, context);
    dd.logger.debug(message, { context, ...metadata });
  }
}
```

**Log Levels by Event:**

```
INFO:
  ✅ POST /api/v1/payments → Success
  ✅ Pago creado con ID xxx
  ✅ Descuento validado

WARN:
  ⚠️ Slow query: payment lookup took 2000ms
  ⚠️ BD connection pool at 75%
  ⚠️ Discount validation took 800ms

ERROR:
  ❌ Payment creation failed: BD error
  ❌ Unexpected exception in controller
  ❌ BD connection lost

CRITICAL:
  🔴 Database unreachable
  🔴 Payment processing circuit breaker open
  🔴 Memory exhaustion
```

**Checklist:**
- [ ] Datadog logger configurado
- [ ] Custom logger service implementado
- [ ] Log levels apropiados
- [ ] Metadata relevante capturada

---

### **Fase 4: Configurar Alertas en Tiempo Real** (20 min)

**Slack Alerts Setup:**

**1. Crear Slack App:**

```
1. Go to https://api.slack.com/apps
2. Create New App → "From scratch"
3. App name: "Lavet Monitoring"
4. Workspace: Select your workspace
5. Create
6. Go to "Incoming Webhooks"
7. Add New Webhook to Workspace
8. Select channel: #alerts (create if needed)
9. Copy Webhook URL
```

**2. Configurar Webhooks en Datadog/Sentry:**

**Datadog:**
```
1. Datadog Dashboard → Monitors → New Monitor
2. Type: Metric
3. Metric: `avg:system.load{*}`
4. Alert threshold: > 2.0
5. Alert: Send notification to #alerts
6. Webhook: Paste Slack webhook URL
```

**Sentry:**
```
1. Settings → Integrations → Slack
2. Add Workspace
3. Select channel: #alerts
4. Create alert rule:
   - When: Error rate > 1%
   - Notify: #alerts
```

**3. Alert Rules:**

```yaml
Critical Alerts (Immediate notification + Page on-call):
  - Backend down (health check failing for 5 min)
  - Error rate > 5%
  - Response time p95 > 2000ms
  - Database connection failed
  - Payment endpoint returning 500 errors
  - Disk space < 10%

High Priority (Notify Slack):
  - Error rate 1-5%
  - Response time p95 100-2000ms
  - Slow query (>500ms) rate > 10/min
  - Memory usage > 80%
  - API rate limit approaching

Low Priority (Daily digest):
  - Performance metrics (p50, p95)
  - User engagement
  - Deployment notifications
```

**Slack Message Format:**

```json
{
  "text": "🔴 Critical Alert: Backend Down",
  "blocks": [
    {
      "type": "header",
      "text": {
        "type": "plain_text",
        "text": "🔴 Critical: Backend Service Down"
      }
    },
    {
      "type": "section",
      "fields": [
        {
          "type": "mrkdwn",
          "text": "*Service:*\nBackend API"
        },
        {
          "type": "mrkdwn",
          "text": "*Environment:*\nProduction"
        },
        {
          "type": "mrkdwn",
          "text": "*Status:*\nDown"
        },
        {
          "type": "mrkdwn",
          "text": "*Time:*\n2026-12-15 19:15:00"
        }
      ]
    },
    {
      "type": "section",
      "text": {
        "type": "mrkdwn",
        "text": "*Health Check:*\n`curl https://api.lavet.com/api/health`\n_Status: 503_"
      }
    },
    {
      "type": "actions",
      "elements": [
        {
          "type": "button",
          "text": {
            "type": "plain_text",
            "text": "View Logs"
          },
          "url": "https://datadog.com/dashboard"
        },
        {
          "type": "button",
          "text": {
            "type": "plain_text",
            "text": "Acknowledge"
          },
          "action_id": "acknowledge_alert"
        }
      ]
    }
  ]
}
```

**Checklist:**
- [ ] Slack workspace configurado
- [ ] Webhook URL en environment variables
- [ ] Alert rules creadas en Datadog/Sentry
- [ ] Canales Slack (#alerts, #incidents)
- [ ] On-call rotation configurada

---

### **Fase 5: Crear Dashboard de Monitoreo** (20 min)

**Datadog Dashboard:**

```
Dashboard: "Lavet Production Overview"

Row 1 - System Health:
  ├─ Backend Status (green/red box)
  ├─ Frontend Status (green/red box)
  ├─ Database Status (green/red box)
  └─ Error Rate (line chart)

Row 2 - Performance:
  ├─ Response Time p50/p95/p99 (line chart)
  ├─ Throughput (requests/sec)
  ├─ Database Connections (gauge)
  └─ Memory Usage (gauge)

Row 3 - Errors:
  ├─ Top Errors (table)
  ├─ Error Rate by Endpoint (table)
  ├─ Error Trend (line chart)
  └─ User Sessions Affected (number)

Row 4 - Business Metrics:
  ├─ Payments Created (counter)
  ├─ Success Rate (gauge)
  ├─ Revenue (number)
  └─ Failed Transactions (counter)

Row 5 - Logs:
  ├─ Recent Errors (logs list)
  ├─ Slow Queries (logs list)
  └─ Warnings (logs list)
```

**Checklist:**
- [ ] Dashboard creado en Datadog
- [ ] Todos los widgets configurados
- [ ] Auto-refresh habilitado (30 sec)
- [ ] Dashboard compartido con equipo
- [ ] Bookmarked en navegador

---

### **Fase 6: Crear Incident Response Plan** (25 min)

**Archivo:** `docs/operations/incident-response.md`

```markdown
# Incident Response Playbook

## Severity Levels

### SEV-1: Critical (Immediate)
- Production down
- Data loss risk
- Payment processing failure
- Security breach

**Response Time:** 15 minutes  
**On-Call:** Page PagerDuty (all hands)

### SEV-2: High (Urgent)
- Degraded performance
- Error rate > 5%
- Partial outage
- Security vulnerability

**Response Time:** 1 hour  
**On-Call:** Notify team lead

### SEV-3: Medium (Normal)
- Minor issues
- Error rate 1-5%
- Performance degradation
- Bug reports

**Response Time:** 4 hours  
**On-Call:** Next business day

---

## Incident Response Steps

### Step 1: Acknowledge (Immediately)
1. Click "Acknowledge" in Slack alert
2. Write in #incidents: "Investigating: [issue]"
3. Create incident in PagerDuty

### Step 2: Assess (5 min)
1. Check health endpoints
   ```bash
   curl https://api.lavet.com/api/health
   curl https://lavet.com/
   ```

2. Check logs/metrics
   - Datadog dashboard
   - Sentry errors
   - Application logs

3. Determine: Root cause? Impact? Severity?

### Step 3: Mitigate (Immediately)
**Option A: Quick Fix**
- Fix in code
- Deploy hotfix
- Verify fix

**Option B: Rollback**
- Identify last good version
- Rollback: `heroku rollback -a lavet-backend-prod`
- Verify functionality

**Option C: Workaround**
- Disable feature causing issue
- Redirect traffic
- Scale up capacity

### Step 4: Communicate (Continuous)
1. Update #incidents with status
2. Post updates every 15 min
3. Notify stakeholders (Product, Ops)
4. If > 30 min, escalate to CTO

### Step 5: Resolve (Confirm)
1. Issue fixed
2. Health checks pass
3. Users unaffected
4. Post: "✅ Resolved" in #incidents

### Step 6: Postmortem (Within 24h)
1. Create incident report
2. Document: What? When? Why? Fix?
3. Action items to prevent recurrence
4. Update runbook if needed

---

## Common Issues & Solutions

### Backend Down

**Checklist:**
1. Check Heroku logs: `heroku logs -a lavet-backend-prod`
2. Check database connection
3. Check environment variables
4. Check disk space: `heroku ps -a lavet-backend-prod`

**Solutions:**
- Restart dyno: `heroku restart -a lavet-backend-prod`
- Redeploy: `git push heroku main`
- Rollback: `heroku rollback -a lavet-backend-prod`

### Database Connection Failed

**Checklist:**
1. Check MongoDB Atlas dashboard
2. Check connection string in env vars
3. Check IP whitelist
4. Check network connectivity

**Solutions:**
- Reconnect: Restart application
- Scale down: Reduce connections
- Check IP whitelist in MongoDB Atlas

### High Error Rate

**Checklist:**
1. Check Sentry top errors
2. Check error rate trend
3. Check affected endpoints
4. Check user impact

**Solutions:**
- Identify affected code
- Deploy fix
- Monitor error rate
- Rollback if needed

### High Response Time

**Checklist:**
1. Check Datadog metrics
2. Check slow queries (>500ms)
3. Check database performance
4. Check memory/CPU

**Solutions:**
- Scale up: Add more dynos
- Optimize query: Add indexes
- Clear cache
- Load test to identify bottleneck

---

## Communication Template

### Initial Notification
"🔴 SEV-2: Investigating payment endpoint errors. Error rate: 2.5% (~250 users affected). Will update in 15 min."

### Status Update
"⚠️ Root cause found: Database connection leak. Deploying fix now. ETA 10 min."

### Resolution
"✅ Resolved: Payment endpoint back to normal. Error rate < 0.1%. All 250 affected users recovered. Postmortem scheduled for tomorrow."

---

## Prevention Checklist

After every incident, verify:
- [ ] Monitoring detected issue? (If not, improve alert)
- [ ] Runbook helped? (If not, update)
- [ ] Could this be automated? (Add pre-flight checks)
- [ ] Update alerting thresholds?
- [ ] Add test to prevent recurrence?
```

**Checklist:**
- [ ] Severity levels definidos
- [ ] Response steps documentados
- [ ] Common issues listados
- [ ] Communication templates
- [ ] Prevention checklist

---

### **Fase 7: Crear Runbook Operacional** (15 min)

**Archivo:** `docs/operations/runbook.md`

```markdown
# Operational Runbook

## Daily/Weekly Tasks

### Daily (09:00 AM)
- [ ] Check monitoring dashboard
- [ ] Review error logs
- [ ] Check performance metrics

### Weekly (Monday 10:00 AM)
- [ ] Review incident reports
- [ ] Check security alerts
- [ ] Review performance trends
- [ ] Plan capacity needs

### Monthly (1st day)
- [ ] Database backup verification
- [ ] Security audit
- [ ] Dependency updates
- [ ] Performance review

---

## Maintenance Tasks

### Database Maintenance
```bash
# Monthly index rebuild
db.payments.reIndex()

# Check slow queries
db.system.profile.find({ millis: { $gt: 500 } }).limit(10)

# Backup (automated, but verify)
mongodump --archive=backup.archive
```

### Dependency Updates

```bash
# Monthly security scan
npm audit
npm audit fix  # If safe

# Monthly update check
npm outdated

# Quarterly major updates
npm update  # With testing
```

### Certificate Renewal

```bash
# Check expiry (automated via Let's Encrypt)
heroku certs:info -a lavet-backend-prod

# Manual renewal if needed
# (Usually Heroku handles automatically)
```

---

## Scaling Procedures

### Vertical Scaling (Add dyno power)
```bash
heroku ps:type premium-1x -a lavet-backend-prod
```

### Horizontal Scaling (Add more dynos)
```bash
heroku ps:scale web=3 -a lavet-backend-prod
```

### Database Scaling
```bash
# In MongoDB Atlas:
1. Go to Cluster → Settings
2. Increase storage quota
3. Scale cluster tier if needed
```

---

## Disaster Recovery

### Full System Restore

**Time to Recovery (RTO):** 30 minutes  
**Data Loss (RPO):** < 1 hour

**Procedure:**
1. Identify failure point
2. Restore from last backup
3. Redeploy application
4. Verify functionality
5. Notify users

### Database Restore

```bash
# Restore from backup
mongorestore --archive=backup.archive

# Verify data
db.payments.count()
```

### Configuration Restore

```bash
# Config is in env variables
# If lost, restore from GitHub Secrets
# Redeploy to repopulate
```

---

## Performance Optimization

### Database Query Optimization

```
1. Identify slow queries (>500ms)
2. Add index if needed
3. Rewrite query if possible
4. Test locally
5. Deploy and monitor
```

### Application Optimization

```
1. Profile with New Relic
2. Identify hot paths
3. Optimize code/DB calls
4. Add caching if needed
5. Deploy and monitor
```

### Deployment Checklist

Before every production deploy:
- [ ] Code reviewed and approved
- [ ] Tests pass (100%)
- [ ] E2E tests pass
- [ ] Staging validated
- [ ] Rollback plan ready
- [ ] Team notified
- [ ] On-call ready
- [ ] Deployment window OK
```

**Checklist:**
- [ ] Daily/weekly/monthly tasks listados
- [ ] Maintenance procedures documentadas
- [ ] Scaling procedures claras
- [ ] Disaster recovery plan completo
- [ ] Performance optimization tips

---

### **Fase 8: Crear Documentación de Monitoreo** (10 min)

**Archivo:** `docs/operations/monitoring.md`

```markdown
# Monitoring & Observability

## Dashboards & Tools

### Production Dashboard
- **URL:** https://app.datadoghq.com/dashboard/xxx
- **Access:** Ask team lead
- **Refresh:** Every 30 seconds
- **Views:** System health, Performance, Errors, Business metrics

### Error Tracking
- **URL:** https://sentry.io/organizations/lavet
- **Service:** Sentry
- **Alert:** #alerts channel
- **Severity:** Automatic routing

### Session Replay
- **Service:** LogRocket
- **URL:** https://app.logrocket.com
- **Purpose:** Debug user issues

---

## SLA (Service Level Agreement)

| Metric | Target | Alert |
|--------|--------|-------|
| Availability | 99.9% | < 99.5% |
| Response Time (p95) | < 500ms | > 1000ms |
| Error Rate | < 0.1% | > 1% |
| Payment Success | 99.5% | < 99% |

---

## Support Contact

| Level | Contact | Response |
|-------|---------|----------|
| SEV-1 | @oncall in Slack | 15 min |
| SEV-2 | @team-lead | 1 hour |
| SEV-3 | @team | 4 hours |

---

## Useful Commands

```bash
# Backend logs
heroku logs -a lavet-backend-prod --tail

# Frontend logs
vercel logs

# Database stats
db.stats()

# Monitor CPU
htop
```
```

**Checklist:**
- [ ] Documentación de monitoreo completa
- [ ] Dashboard URLs listadas
- [ ] SLA definido
- [ ] Contactos y escalación
- [ ] Comandos útiles documentados

---

## ✅ Criterios de Éxito Maintenance & Monitoring

**Debe cumplir TODOS estos:**

- [ ] APM agent (New Relic) instalado y funcionando
- [ ] Error tracking (Sentry) configurado
- [ ] Log aggregation (Datadog) funcionando
- [ ] Alertas Slack configuradas y probadas
- [ ] Dashboard de monitoreo visible
- [ ] On-call rotation configurado
- [ ] Incident response plan documentado
- [ ] Runbook operacional completo
- [ ] SLA definido y comunicado
- [ ] Team entrenado en procedures

---

**El sistema está monitoreado 24/7 y listo para producción** 📊🚀
