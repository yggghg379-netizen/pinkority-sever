# Как добавлять собственные песни

Файлы загружаются прямо в GitHub-репозиторий через **Add file → Upload files**.

## 1. MP3
Загрузи аудиофайл в папку `mp3/`, например:
`mp3/ya-ne-budu-spat.mp3`

## 2. Обложка
Загрузи картинку в папку `cdn/`, например:
`cdn/ya-ne-budu-spat.jpg`

Поддерживаются JPG, JPEG, PNG и WebP.

## 3. Добавь песню в каталог
Открой `tracks.json` в корне репозитория и добавь объект. Пример:

```json
[
  {
    "slug": "ya-ne-budu-spat",
    "title": "Я не буду спать",
    "artist": "Имя исполнителя",
    "file": "ya-ne-budu-spat.mp3",
    "cover": "/cdn/ya-ne-budu-spat.jpg"
  }
]
```

Если песен несколько, разделяй объекты запятыми внутри массива. Значение `file` — только имя MP3-файла из папки `mp3/`. Значение `cover` — путь к картинке из папки `cdn/`. Поле `slug` должно быть уникальным и состоять из латинских букв, цифр и дефисов.

После коммита Vercel развернёт обновление. Собственные песни появятся в ответе `/api/search`, а воспроизводиться будут через `/api/play?id=local-<slug>`.

**Важно:** это загрузка через GitHub, а не отдельная форма на сайте. MP3 и картинки становятся файлами репозитория и разворачиваются вместе с сайтом. Не загружай сюда огромные аудиофайлы.


## Статус доступа к песне

У объекта в `tracks.json` можно указать `access`:

- `"playable"` — полная версия из `mp3/` (значение по умолчанию).
- `"preview"` — короткий файл предпрослушивания. Дополнительно укажи `previewFile`.
- `"blocked"` — воспроизведение запрещено.

Пример записи с предпрослушиванием:

```json
{
  "slug": "example-track",
  "title": "Example Track",
  "artist": "Artist",
  "file": "example-track-full.mp3",
  "previewFile": "example-track-preview.mp3",
  "cover": "/cdn/example-track.jpg",
  "access": "preview"
}
```

Для `preview` загрузи оба MP3 в `mp3/`. API будет отдавать только `previewFile`, а не полную версию. Для `blocked` API вернёт HTTP 403.

## API

- `GET /api/search?q=название&access=playable&limit=25` — поиск по Audius и локальному каталогу. `access`: `all`, `playable`, `preview`, `blocked`.
- `GET /api/catalog?q=слово&access=all&limit=50&offset=0` — локальный каталог с пагинацией.
- `GET /api/track?id=local-example` — сведения об одном треке.
- `GET /api/play?id=local-example` — воспроизведение с проверкой доступа.
- `GET /api/trending?limit=20` — локальные релизы и тренды Audius.
- `GET /api/health` — состояние музыкального API и список маршрутов.

Audius может не предоставлять полноценный поток для каждого трека. Если провайдер не подтверждает возможность стриминга, API не помечает такой трек как `playable`.
