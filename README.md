# Угадай аниме

## Запуск
1. Установи Node.js (LTS).
2. В папке проекта: `npm install`, затем `npm start`.
3. Открой http://localhost:3000

## Игра с друзьями через интернет
Залей папку на GitHub и создай Web Service на Render или аналоге (build: `npm install`, start: `npm start`). Ссылку отправь друзьям.

## Картинки (Сцены, Глаза, Обувь)
Положи файл в `public/images/` и добавь в `questions.json`:

    {"mode":"eyes","diff":"easy","answer":"Naruto","alt":["Наруто"],"img":"images/1.jpg"}

Режим станет доступен после перезапуска. `mode`: chars, scenes, shoes, eyes, food, desc.
