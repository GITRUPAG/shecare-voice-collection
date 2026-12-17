# SheCare Voice Lab — React + Google Drive upload

## 1. Create the Google Drive receiver
1. Sign in to the Google account where you want the recordings stored.
2. Open https://script.google.com/ and create a New project.
3. Replace the editor contents with `google-apps-script/Code.gs` from this project.
4. Click **Deploy → New deployment**.
5. Select **Web app**.
6. Set **Execute as: Me**.
7. Set **Who has access: Anyone** (the web app needs to accept submissions from participants who are not signed into your Google account).
8. Click Deploy and authorize the requested Google Drive and Sheets permissions.
9. Copy the Web app URL ending in `/exec`.

Important: anyone with the URL can submit files to this receiver. Do not publish the URL as a public upload endpoint without considering spam/abuse. Share it only through your recording website and monitor the Drive folder.

## 2. Configure the React website
1. In the project root, copy `.env.example` to a new file named `.env`.
2. Replace the example URL with your deployed Apps Script `/exec` URL.
3. Run:

```bash
npm install
npm run dev
```

4. Open the Vite URL, complete 5 positive and 5 negative recordings, then click **Submit all 10 to Google Drive**.

## 3. Where the recordings go
The Apps Script creates a private Drive folder named `SheCare Voice Recordings` and a Google Sheet named `SheCare Recording Submissions`. Audio files are stored in the Drive folder; the sheet records participant, language, recording type, submission ID and Drive file ID.

## Important limitations
- This is a simple prototype, not a production-secure upload service. The Apps Script URL is public to anyone who has it; add stronger abuse protection before broad public launch.
- Browser `fetch` uses `no-cors`, so the page cannot read Google's response or prove that the upload succeeded. After submitting, check the Drive folder and sheet. Keep local backups until verified.
- Large audio uploads may exceed Apps Script request/runtime limits. Keep clips short.
- The browser records WebM/Opus in supported browsers. Convert to 16 kHz mono WAV in your dataset preprocessing step.
- Do not collect voices without informed consent. Explain the purpose, retention and deletion process to participants.
