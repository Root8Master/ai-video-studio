# Operations notes

## Check containers
```bash
docker compose --env-file infra/.env -f infra/docker-compose.yml ps
docker compose --env-file infra/.env -f infra/docker-compose.yml logs --tail=100 api worker redis frontend
```

## Check Celery worker connectivity
```bash
docker compose --env-file infra/.env -f infra/docker-compose.yml exec worker   celery -A worker.celery_app:celery inspect ping
```

## Stop / start
```bash
docker compose --env-file infra/.env -f infra/docker-compose.yml down
docker compose --env-file infra/.env -f infra/docker-compose.yml up -d
```

The frontend currently runs in development mode. Before production, build a production
Next.js image, add authentication, configure HTTPS/reverse proxy, and remove public
or unauthenticated access.
