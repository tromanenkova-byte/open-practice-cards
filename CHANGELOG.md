# Changelog

## 0.1.9-alpha (2027-01-01)
- P0: В `scripts/fetch-museum-deck.mjs` убран неверный фильтр по `departmentId` и широкий поиск; загрузка переведена на фиксированный кураторский список из 32 проверенных ID (по 4 на 8 тем) плюс 10 резервных ID с проверкой `isPublicDomain === true`, официального TLS, типа, `sha256` и отката без повреждения старой колоды при `< 24` карт.
- P0: `captionLabel` (`Карта №xx` / `Card #xx`) проброшен через `loadLocalMuseumDeck`, сериализатор `/api/catalog` в `src/server.mjs` и `src/public/app.js`, при этом `alt` сохраняет название произведения и автора.
- P0: В `src/public/index.html` добавлено правило `#lightboxModal[hidden] { display: none !important; }` (убран блокирующий оверлей на старте), а в `src/public/app.js` добавлена кнопка просмотра выбранной открытой карточки до размещения.
- P1: Обновлены версии до `0.1.9-alpha` (включая лог сервера в `src/server.mjs`), сохранены тесты `v0.1.8` и добавлена проверка `captionLabel` в `tests/mvp.test.mjs`.
