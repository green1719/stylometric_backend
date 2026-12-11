# Индекс, страницы и лента

## Подготовка данных

Запустите Docker, затем приложение и сервисы обычной командой:

```bash
docker compose -f stylometry_docker-compose.yml up -d --build
docker compose -f stylometry_docker-compose.yml exec -T postgres psql -U stylometry_user -d stylometry_db < migrations/002_lab_indexes_seed.sql
```

Скрипт добавляет 120 000 опубликованных учебных образцов, не изменяя существующие записи; повторный запуск не дублирует их. Для нестандартных `DB_USER` и `DB_NAME` подставьте свои значения. Проверьте количество:

```bash
docker compose -f stylometry_docker-compose.yml exec postgres psql -U stylometry_user -d stylometry_db -c 'SELECT count(*) FROM "StylometrySamples" WHERE "Status" = '\''published'\'';'
```

## Показ

Откройте React из отдельного репозитория `stylometric_frontend` на `/grid`. Ползунок меняет SQL-фильтр `"AverageSentenceLength" <= значение`, кнопки переключают страницы по 20 карточек. Запрос `GET /api/samples?page=2&limit=20&stylometry_avg_len=4.5` возвращает `items`, `page`, `limit`, `total`; больше 50 карточек API не принимает.

Для сравнения планов и фактического времени одного запроса запустите:

```bash
docker compose -f stylometry_docker-compose.yml exec -T postgres psql -U stylometry_user -d stylometry_db < migrations/003_index_benchmark.sql
```

В первом плане индекс есть, во втором он удалён внутри транзакции. `ROLLBACK` восстанавливает его. Сравните `Execution Time`, `Buffers`, `Index Scan` и `Seq Scan/Sort`; повторите измерение после прогрева кэша. Индекс `idx_samples_published_length_id` покрывает фильтр и порядок `("AverageSentenceLength", "ID")` для опубликованных строк.

Откройте `/feed`: первая загрузка вызывает `GET /api/samples/feed/batch?session=<uuid>&batch=0`, сохраняет JSON-массив до 100 карточек в Redis под ключом `feed:v1:<user-id>:<session>:0` на 24 часа. Следующий набор запрашивается после последней карточки. Для гостя `user-id` равен `0`, для вошедшего пользователя это ID из проверенного JWT. Нумерация видна над карточкой. При наличии более 100 опубликованных образцов каждый набор содержит ровно 100 уникальных ID.

Проверка ключей и числа карточек (подставьте ключ из `SCAN`):

```bash
docker compose -f stylometry_docker-compose.yml exec redis redis-cli --scan --pattern 'feed:v1:*'
docker compose -f stylometry_docker-compose.yml exec -T redis redis-cli --raw GET 'feed:v1:0:<session>:0' | python3 -c 'import json,sys; cards=json.load(sys.stdin); print(len(cards), len({c["stylometry_sample_id"] for c in cards}))'
```

Docker и PostgreSQL должны быть запущены для SQL-замера и просмотра Redis. Генератор случайного набора использует `ORDER BY random()` один раз на каждые 100 карточек, поэтому получение нового набора может быть медленнее чтения уже сохранённого набора.
