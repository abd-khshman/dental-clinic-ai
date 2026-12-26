# Dental Clinic AI System

A web app for a small dental clinic. It keeps patients, visits and payments, and has an AI assistant that answers the
staff's questions and prepares new records for them to review.

**Live app: https://dental-clinic-ai-xveu.onrender.com**

This is a portfolio project. All the data is fake.

<div dir="rtl">

**بالعربية:** نظام لإدارة عيادة أسنان: المرضى والزيارات والدفعات، مع مساعد ذكي يجيب عن أسئلة الموظفين ويجهّز الزيارات
والدفعات ليراجعوها قبل الحفظ. الموقع بالعربية والإنجليزية، وكل البيانات فيه وهمية.

للتجربة، افتح [الموقع](https://dental-clinic-ai-xveu.onrender.com) واضغط زر **«جرّب الموقع كسكرتير»**، دون حساب أو كلمة سر.
قد يحتاج الموقع إلى دقيقة تقريباً ليفتح في المرة الأولى.

</div>

## Screenshots

| | |
|---|---|
| ![The assistant page, with a payment that the assistant prepared and a button to review and save it](screenshots/assistant.png) | ![A patient's page in Arabic, with the balance, visits and payments](screenshots/patient.png) |
| **Assistant:** it prepares a payment, and the user reviews and saves it | **Patient page:** the balance, the visits and the payments |
| ![The patient list in English, with a card for each patient](screenshots/patients.png) | ![The login page in Arabic, with a button for visitors](screenshots/login.png) |
| **Patient list,** in English | **Login page,** with the button for visitors |

## Try it

1. Open the [live app](https://dental-clinic-ai-xveu.onrender.com). It runs on free hosting and sleeps when nobody uses it,
   so the first visit can take about a minute.
2. The app opens in Arabic. For English, press **English**.
3. Press **Try the app as a secretary**. You do not need an account.
4. Open a patient to see their visits, payments and balance.
5. Open **Assistant** and press one of the example questions, or write your own in Arabic or English.

You can add and edit anything, but please do not enter real personal information: other visitors can see it.

## Features

**The clinic**

- Patients, with a search by name, file number or phone. The search also finds Arabic names typed with different letter
  forms (أ / ا, ة / ه), and Arabic digits.
- Visits, payments and refunds, with the balance of each patient.
- Two roles: the doctor and the secretary can both view, add and edit, and only the doctor can delete.
- An audit log that records who added, changed or deleted something, and the old and new values. For now, the doctor reads
  it through the API, and it has no page yet.
- Arabic (right to left) and English.

**The AI assistant**

- Answers questions about a patient: balance, visits, payments and medical notes. It gets the answers from the database
  with tool calling.
- Answers questions about the clinic, such as prices, working hours and instructions after a treatment. It searches the
  clinic's documents by meaning (RAG with pgvector).
- Prepares a new visit, payment or refund from a sentence. It never saves anything by itself: the user reviews the form and
  saves it.

## Built with

| Part | Technologies |
|---|---|
| Frontend | React 19, Vite, React Router, react-i18next, plain CSS |
| Backend | Node.js 24, Express 5, Zod, JWT in an httpOnly cookie |
| Database | PostgreSQL 17 with pgvector |
| AI | Gemini API: tool calling and embeddings |
| Tests | `node:test` with a real database, Vitest and Testing Library |
| Hosting | Docker, Render (app) and Neon (database) |

## Architecture

```mermaid
flowchart TB
    browser["Browser<br>React app in Arabic and English"]

    subgraph render["Render: one Docker image, running Express"]
        files["Built React files"]
        api["API<br>login, roles, validation, audit log"]
        agent["AI agent<br>the loop and its tools"]
    end

    db[("Neon<br>PostgreSQL 17 + pgvector")]
    gemini["Gemini API<br>LLM and embeddings"]

    browser -->|"opens the app"| files
    browser -->|"requests to /api"| api
    api -->|"a question to the assistant"| agent
    api -->|"reads and writes"| db
    agent -->|"only reads"| db
    agent -->|"conversation and tool results"| gemini
```

What happens when the user asks the assistant a question:

1. The API sends the conversation to the LLM, with a list of tools it can ask for, such as `search_patients`,
   `get_patient_balance` and `search_documents`.
2. The LLM cannot run anything. It answers with the name of a tool and its arguments. The server checks them, runs the tool,
   and sends the result back.
3. This repeats until the LLM has an answer, with a limit of 5 requests and 60 seconds for each question.
4. For a new visit or payment, the tool only prepares the values. The page opens them in the normal form, and the user saves
   it through the same API as any other record.

## Main decisions

1. **The assistant never saves anything by itself.** It shows the visit or payment that it prepared, and the user confirms
   it. The model can make mistakes, so a person checks every record first.
2. **An important rule is in the code, not only in the instructions.** The model used to find a price in the clinic's
   documents and prepare a visit with it, without asking. Instructions alone did not stop it. Now, after a search in the
   documents, the server refuses to prepare a visit or payment until the user sends another message.
3. **The balance is calculated, never stored.** It comes from the visits, payments and refunds each time, so it always
   matches them. A stored copy could become wrong without anyone noticing.
4. **Money is exact.** `FLOAT` can round an amount, so money is stored as `NUMERIC(10,3)`. The 3 decimals are for fils: one
   dinar is 1,000 fils.
5. **Records are never really deleted, and every change is logged.** A deleted record is only hidden, so the history stays.
   A change and its audit log row are saved in one transaction: both, or neither. The record is also locked during an edit,
   so two employees cannot change it at the same moment.
6. **The login token is in an httpOnly cookie.** The browser sends it with each request, but JavaScript in the page cannot
   read it. A harmful script could steal it from `localStorage`.

## Run it on your computer

You need [Docker](https://www.docker.com/) and [Node.js 24](https://nodejs.org/). The commands work in PowerShell, and in the
terminal of macOS and Linux.

1. Get the code, and create your settings file:

   ```shell
   git clone https://github.com/abd-khshman/dental-clinic-ai.git
   cd dental-clinic-ai
   cp .env.example .env
   ```

2. Open `.env` and set `JWT_SECRET` to any long random text. For the assistant, also set `GEMINI_API_KEY`: you can create a
   free key in [Google AI Studio](https://aistudio.google.com). Everything else works without it. The other values can stay
   as they are on your own computer.

3. Start the database, and wait until `docker compose ps` shows `healthy`:

   ```shell
   docker compose up -d
   docker compose ps
   ```

4. Create the tables. Run each command once, in this order:

   ```shell
   docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -f /migrations/001_initial_schema.sql'
   docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -f /migrations/002_payment_type_and_date.sql'
   docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -f /migrations/003_document_chunks.sql'
   ```

5. Add the accounts and 30 fake patients, and start the API:

   ```shell
   cd server
   npm install
   npm run seed
   npm run seed:demo
   npm run dev
   ```

6. In a second terminal, start the frontend from the project folder, then open http://localhost:5173:

   ```shell
   cd client
   npm install
   npm run dev
   ```

If you set a Gemini key, also run `npm run seed:documents` once from `server/`. It saves the clinic's documents, so the
assistant can search them.

To run the whole app in Docker, like the published one, run `docker compose up -d --build app` after step 5, and open
http://localhost:8080.

## Tests

There are 403 tests: 199 for the server and 204 for the pages. None of them calls Gemini: its answers are written in the
tests, so they check this code and not how the real model behaves.

**Server.** The tests send real requests to the API, with a real PostgreSQL database of their own, so they also check the SQL
and the migrations. Create that database once, from the project folder:

```shell
docker compose exec db sh -c 'createdb -U "$POSTGRES_USER" dental_clinic_test'
```

Then run `npm test` from `server/`. Each run deletes and rebuilds the tables of the test database only.

**Pages.** Run `npm test` from `client/`. These tests use a fake API, so they need no server and no database.

## Limits of the AI

- **It is not for a real clinic.** The app uses the free tier of the Gemini API. Google can use what is sent there to
  improve its products, and its terms do not allow use in clinical practice or for medical advice.
- **It can be busy.** The free tier accepts about 15 requests in a minute, shared by all the visitors, and one question
  needs about 2 to 4 of them. There is also a daily limit. If the assistant is busy, wait a minute and try again.
- **It is closed for visitors from the European Economic Area, the UK and Switzerland,** because of the terms of the free
  tier. The rest of the app works there.
- **It can make mistakes,** so check its answers in the patient's file.

## Credits

This product includes GeoLite2 data created by MaxMind, available from https://www.maxmind.com. The app uses it, through
the [`geoip-country`](https://github.com/sapics/geoip-country) package, to find the country of a visitor.
