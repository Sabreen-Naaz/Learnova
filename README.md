# LEARNOVA

**Learn. Explore. Discover. Evolve.**

LEARNOVA is a self-contained React + Vite frontend demo for a personalized learning platform. It uses localStorage for demo authentication and profile persistence; it does not provide production security or a backend.

## Run in VS Code on Windows

1. Extract `LEARNOVA.zip`.
2. Open Visual Studio Code.
3. Click **File → Open Folder**.
4. Select the extracted `LEARNOVA` folder.
5. Open **Terminal → New Terminal**.
6. Run:

```bash
npm install
```

7. After installation completes, run:

```bash
npm run dev
```

8. Open the local URL displayed in the terminal, usually:

```text
http://localhost:5173/
```

## Implemented

- Demo registration, login, logout, validation, and localStorage account persistence.
- Guided onboarding with conditional school/college academic fields.
- Multi-select subjects; only selected subjects appear in the dashboard and subjects page.
- Avatar studio with character, skin tone, hairstyle, hair colour, outfit, glasses, accessory, and background controls.
- Five AI companions with custom name, communication style, greeting preview, and persistence.
- Dashboard, subjects, progress, profile editing, responsive navigation, and localStorage restoration.
- No paid APIs, external image URLs, or missing assets.

## Limitations

This is a frontend demonstration. Authentication, AI responses, progress data, and profile storage are simulated in the browser with localStorage. A production release would need a secure backend, real identity management, database, and AI service integration.
