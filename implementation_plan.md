# 💣 BomberMan Multiplayer — Implementation Plan

## Overview

Полноценная сетевая 2D-игра Bomberman с несколькими режимами, современной графикой, ботами и мультиплеером по IP (LAN/WiFi). Игра работает в браузере на ПК, Android и iOS — без установки приложений. Построена на Node.js сервере + чистый HTML/CSS/JavaScript на клиенте.

---

## Architecture Overview

```
bomberman/
├── server/              ← Node.js WebSocket + HTTP сервер
│   ├── index.js         ← Точка входа, HTTP + WS
│   ├── gameServer.js    ← Игровая логика на сервере
│   ├── gameState.js     ← Серверный стейт игры
│   ├── botAI.js         ← Логика ботов
│   └── mapGenerator.js  ← Генератор карт
└── client/              ← Чистый HTML/CSS/JS
    ├── index.html       ← Точка входа
    ├── style.css        ← Глобальные стили
    └── src/
        ├── main.js          ← Инициализация
        ├── network.js       ← WebSocket клиент
        ├── renderer.js      ← Canvas-free рендер через DOM
        ├── inputHandler.js  ← Управление (WASD, стрелки, геймпад)
        ├── soundManager.js  ← Звуки
        ├── screens/
        │   ├── mainMenu.js      ← Главное меню (стиль Minecraft)
        │   ├── lobbyScreen.js   ← Лобби + ожидание игроков
        │   ├── gameScreen.js    ← Основной экран игры
        │   ├── modeSelect.js    ← Выбор режима игры
        │   └── resultsScreen.js ← Результаты
        └── game/
            ├── map.js           ← Рендер карты
            ├── player.js        ← Рендер игрока
            ├── bomb.js          ← Рендер бомбы/взрыва
            └── powerUp.js       ← Рендер бонусов
```

---

## Tech Stack

| Слой | Технология | Причина |
|------|-----------|---------|
| Сервер | **Node.js + ws** | Лёгкий WebSocket сервер без зависимостей |
| HTTP | **Node.js http** | Раздача клиентских файлов по IP |
| Клиент | **Vanilla JS + DOM** | 60fps без Canvas, CSS анимации |
| Стиль | **Vanilla CSS** | Glassmorphism + CSS Grid для карты |
| Шрифты | **Google Fonts (Press Start 2P + Inter)** | Pixel-стиль |
| Звук | **Web Audio API** | Без зависимостей |

> **Без Canvas** — карта рендерится через CSS Grid + DOM-элементы с CSS трансформами. Это позволяет использовать CSS анимации для взрывов, анимации игроков и эффектов.

---

## User Review Required

> [!IMPORTANT]
> **Структура проекта:** Игра будет в папке `d:\Git Repozetiry\bomberman`. Сервер запускается командой `node server/index.js`, клиент открывается по адресу `http://[ваш-IP]:3000` с любого устройства в одной WiFi сети.

> [!WARNING]
> **Canvas vs DOM:** Задание требует **без Canvas**. Карта будет рендериться через CSS Grid (15×13 клеток). При большом количестве взрывов возможно снижение FPS — оптимизируем через `will-change: transform` и батчинг DOM-обновлений.

> [!IMPORTANT]
> **Мобильные приложения:** Нативных `.apk` / `.ipa` в рамках этого проекта не будет — это потребует React Native/Flutter. Вместо этого игра работает как **PWA (Progressive Web App)** — пользователь может "Добавить на главный экран" на Android/iOS и играть как обычное приложение. Для iOS подключение через IP в одной WiFi сети.

---

## Game Modes

### 1. 🏆 Classic — Last Man Standing
- Классический Bomberman
- Последний выживший победил
- 3 жизни у каждого

### 2. ⭐ Score Attack — Кто больше очков
- Таймер 3 минуты
- Очки за: уничтожение блоков (+5), убийство игрока (+100), подбор бонуса (+10)
- Победитель по итогам таймера

### 3. 🏰 Territory Defense — Защита территории
- Карта делится на зоны (по одной на игрока)
- Блоки в своей зоне дают +1 к защите при взрыве
- Побеждает тот, кто захватил больше территории к концу раунда

---

## Controls

| Игрок | Движение | Бомба |
|-------|---------|-------|
| P1 (WASD) | W A S D | Space |
| P2 (Arrows) | ↑ ↓ ← → | Enter |
| P3 (IJKL) | I J K L | U |
| P4 (Numpad) | 8 4 6 2 | 5 |
| Online | WASD | Space |

---

## Network Design

```
Client ──[WS]──► Server
                 ├── Room Manager (лобби)
                 ├── Game Loop (60fps tick)
                 ├── State Broadcast (все клиенты)
                 └── Bot AI (заполняет пустые слоты)
```

**Протокол сообщений (JSON):**
- `JOIN` → вход в лобби с никнеймом
- `READY` → игрок готов
- `INPUT` → нажатие клавиши (move/bomb)
- `GAME_STATE` → полный стейт (от сервера, 60 раз/сек)
- `CHAT` → сообщение в чат
- `GAME_OVER` → конец игры
- `MODE_SELECT` → выбор режима

**IP Failover:** Если порт 3000 занят → автоматически переходит на 3001, 3002...

---

## Proposed Changes

### Component 1: Server

#### [NEW] server/index.js
Точка входа. HTTP сервер раздаёт `client/` файлы. WebSocket сервер принимает подключения. Автоматически находит свободный порт (3000-3010).

#### [NEW] server/gameServer.js
Менеджер комнат и игровых сессий. Управляет лобби, стартом игры, игровым циклом (setInterval 16ms = ~60fps), рассылкой стейта.

#### [NEW] server/gameState.js
Чистый JavaScript объект с полным состоянием игры: карта, игроки, бомбы, взрывы, бонусы, очки, таймер.

#### [NEW] server/botAI.js
Простой AI для ботов. Алгоритм: уходить от взрывов > ставить бомбы рядом с блоками > преследовать ближайшего игрока. BFS для pathfinding.

#### [NEW] server/mapGenerator.js
Генерация случайной карты: фиксированные стены по шаблону, случайные блоки (70% заполненность). Гарантия безопасной зоны старта для каждого игрока.

---

### Component 2: Client — Screens

#### [NEW] client/index.html
PWA-ready HTML с манифестом, мета-тегами для мобильных.

#### [NEW] client/style.css
Дизайн-система: CSS переменные, тёмная тема (#0a0a0f), неоновые акценты (#ff6b35, #00d4ff), glassmorphism карточки, pixel-font стиль.

#### [NEW] client/src/screens/mainMenu.js
Главное меню в стиле Minecraft: анимированный фон (летящие частицы/пиксели), большой логотип с glow-эффектом, кнопки: Play, Settings, How to Play. Плавные переходы между экранами.

#### [NEW] client/src/screens/lobbyScreen.js
Экран лобби: 4 слота игроков (занятые/свободные/бот), таймер ожидания (20 сек → 10 сек), чат, кнопка добавить бота, выбор режима игры.

#### [NEW] client/src/screens/gameScreen.js
Основной игровой экран: карта 15×13, HUD с жизнями/очками/таймером, мини-карта, чат.

#### [NEW] client/src/screens/resultsScreen.js
Экран результатов: таблица лидеров, анимация победителя, кнопки "Play Again" / "Main Menu".

---

### Component 3: Client — Game Engine

#### [NEW] client/src/game/map.js
Рендер карты через CSS Grid. Каждая клетка — `<div>` с CSS классом (wall/block/floor/explosion). CSS анимации для взрывов через `@keyframes`.

#### [NEW] client/src/game/player.js
Рендер игроков: CSS-спрайты (emoji + CSS градиенты для современного вида), анимации движения, death-анимация.

#### [NEW] client/src/game/bomb.js
Рендер бомбы (пульсирующая анимация) и взрыва (CSS luma-эффект, 4 направления).

#### [NEW] client/src/game/powerUp.js
Рендер бонусов с иконками и bounce-анимацией.

#### [NEW] client/src/renderer.js
Главный рендерер. Получает игровой стейт от сервера → батчит DOM-обновления → применяет за один кадр (requestAnimationFrame). Цель: 60fps.

#### [NEW] client/src/inputHandler.js
Слушает клавиатуру. Для локального мультиплеера на одном ПК — раздельные WASD/Стрелки. Для онлайн — отправляет события на сервер через WebSocket.

#### [NEW] client/src/network.js
WebSocket клиент. Автоматически переподключается при разрыве. Парсит JSON-сообщения от сервера.

---

### Component 4: Assets & PWA

#### [NEW] client/manifest.json
PWA манифест для установки на мобильные устройства.

#### [NEW] client/sw.js
Service Worker для офлайн-кеширования (клиент работает без интернета в локальной сети).

---

## Open Questions

> [!IMPORTANT]
> **1. Количество режимов для старта:** Реализовать все 3 режима сразу или начать с Classic + Score Attack?
> *Рекомендация: начну со всеми тремя, так как логика на сервере.*

> [!IMPORTANT]  
> **2. Звуки:** Использовать Web Audio API (процедурные пиксельные звуки без файлов) или предоставить аудио-файлы?
> *Рекомендация: процедурные звуки через Web Audio API — нет зависимостей от файлов.*

> [!IMPORTANT]
> **3. Разрешение экрана:** Игра под мобильный тоже (portrait/landscape)? Или только landscape?
> *Рекомендация: landscape-first, но адаптивно для мобильных.*

---

## Verification Plan

### Automated
```bash
node server/index.js
# → Открыть http://localhost:3000 в 4 вкладках
# → Проверить 60fps через Chrome DevTools Performance
# → Проверить WebSocket в Network tab
```

### Manual
1. Запустить сервер → открыть на ПК и телефоне по IP
2. Проверить все 3 режима игры
3. Проверить локальный мультиплеер (2 игрока на 1 ПК)
4. Проверить замену пустых слотов ботами
5. Проверить таймеры лобби (20s → 10s)
6. Проверить power-ups (бомбы, пламя, скорость)
7. Проверить чат
8. Проверить IP failover (занятый порт)

---

## Implementation Order

1. `server/` — ядро сервера + игровая логика
2. `client/index.html` + `style.css` — дизайн-система
3. `client/src/screens/mainMenu.js` — главное меню
4. `client/src/network.js` — WebSocket клиент
5. `client/src/screens/lobbyScreen.js` — лобби
6. `client/src/game/` — игровые компоненты
7. `client/src/screens/gameScreen.js` — игровой экран
8. `server/botAI.js` — боты
9. `client/src/screens/resultsScreen.js` — результаты
10. PWA манифест + Service Worker

---

## Estimated Size

| Компонент | Файлов | Строк кода |
|-----------|--------|------------|
| Server | 5 | ~800 |
| Client Screens | 5 | ~600 |
| Client Game | 5 | ~500 |
| Client Core | 3 | ~300 |
| Styles | 1 | ~400 |
| **Итого** | **~20** | **~2600** |
