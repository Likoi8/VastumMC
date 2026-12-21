# VastumMC — сайт сервера

Статический лендинг русскоязычного Minecraft-сервера **VastumMC** (Minecraft 26.3).

- Адрес: `vastum-mc.duckdns.org` (порт `25565`)
- Сайт: GitHub Pages из ветки `main` (корень репозитория)
- Технологии: чистый HTML, CSS и JavaScript, без сборки и внешних зависимостей

## Локальный запуск

Открой `index.html` в браузере или запусти простой сервер:

```bash
python3 -m http.server 8080
```

## Структура

- `index.html` — разметка лендинга
- `styles.css` — тёмная teal/gold тема в стиле логотипа сервера
- `script.js` — копирование адреса, онлайн-статус через mcstatus.io, анимация частиц
- `logo-mark.png` — логотип сервера без фона
- `server-icon.png` — квадратная иконка сервера для favicon
