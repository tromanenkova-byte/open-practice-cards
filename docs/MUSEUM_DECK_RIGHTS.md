# Права на локальную колоду `museum_horizons` (v0.1.9-alpha)

Код прототипа распространяется под лицензией **MIT** (`LICENSE`).
Права на изображения колоды `museum_horizons` учитываются **отдельно** от кода.

- Источник: **The Metropolitan Museum of Art Open Access API** (`collection/v1/objects/{id}`, кураторский список с проверкой `isPublicDomain === true`).
- Лицензия изображений: **CC0-1.0** (Public Domain Dedication).
- Каждая карта в `src/public/decks/museum_horizons/manifest.json` сохраняет `objectID`, `creditLine`, `title`, `sourceUrl`, `imageUrl`, `rightsUrl`, `license: "CC0-1.0"`, `sha256`, `captionLabel`, внутренний тег `category` и локальный `src`.
- Сессия в браузере не обращается к внешним хостам.
