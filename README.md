# Chess AI — Poco X7

Мобильный шахматный помощник: интерактивная доска, легальные ходы, Stockfish 19 Lite, стрелка лучшего хода, оценка позиции и краткое объяснение идеи.

## Публикация
GitHub Actions автоматически собирает Vite-приложение и публикует его в GitHub Pages после каждого push в main. В Settings → Pages выберите **GitHub Actions**, если GitHub попросит выбрать источник.

После успешного workflow приложение будет доступно по адресу:
https://ebog150715-glitch.github.io/stockfish-mobile/

На Poco X7 откройте ссылку в Chrome → меню ⋮ → «Установить приложение» / «Добавить на главный экран».

## Локальная сборка
`npm ci`
`npm run build`

Stockfish копируется из npm-пакета в public/engine во время сборки.
