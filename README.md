# AdUniver CRM

Інформаційна управляюча система для рекламної агенції.
Фокус: інтернет-реклама, керування замовленнями, ролями команди, підготовка контенту до публікації, і модуль інтеграції з ChatGPT для генерації чернеток брифів/креативів.

## Технології

- Next.js 16 (App Router)
- Node.js 22 LTS (мінімум `>=20.9.0`)
- MUI + MUI DataGrid
- NextAuth (credentials + JWT)
- MongoDB (NoSQL) + Mongoose
- Docker + Docker Compose

## Ролі доступу

- `admin` - повний доступ
- `client` - замовник реклами (особа/компанія)
- `manager` - ведення проєктів і комунікація з клієнтом
- `developer` - створення web-реклами
- `designer` - створення дизайну реклами

## Локальний запуск

1. Скопіюйте `.env.example` у `.env` і заповніть значення.
2. Переключіться на Node.js 22 (або будь-який `>=20.9.0`):

```bash
nvm install 22
nvm use 22
```

3. Встановіть залежності:

```bash
npm ci
```

4. Запустіть dev-сервер:

```bash
npm run dev
```

5. Засійте демо-користувачів (один раз):

```bash
curl -X POST http://localhost:3000/api/setup/seed \
  -H "x-setup-token: <SETUP_TOKEN_З_ENV>"
```

Після seed доступні акаунти:

- `admin@aduniver.local` / значення `SEED_ADMIN_PASSWORD`
- `client@aduniver.local` / `client12345!`
- `client2@aduniver.local` / `client212345!`
- `manager@aduniver.local` / `manager12345!`
- `developer@aduniver.local` / `developer12345!`
- `designer@aduniver.local` / `designer12345!`

## Docker запуск

1. Підготуйте `.env` на основі `.env.example`.
2. Запустіть контейнери (локальний варіант без залежності від версії Node на хості):

```bash
docker compose up -d --build mongo app
```

## Базові URL

- `/login` - сторінка входу
- `/dashboard` - захищена адмін-панель
- `/api/auth/[...nextauth]` - auth endpoint
- `/api/setup/seed` - seed користувачів (через `x-setup-token`)
