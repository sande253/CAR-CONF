# Groq Copilot Setup

The Copilot now uses Groq on the Flask backend when a `GROQ_API_KEY` value is present in `.env` or in the environment.

If no key is configured, the app falls back to the built-in demo parser automatically.

## What Changed

- The browser no longer stores an API key.
- Chat requests go to `POST /api/copilot`.
- The backend calls Groq and returns:
  - a natural-language reply
  - structured UI actions like `set_color` and `set_view`

## Use The `.env` File

Update [`.env`](</C:/carconfig/.env>) with your credentials:

```dotenv
GROQ_API_KEY="your_groq_api_key"
GROQ_MODEL="llama-3.3-70b-versatile"
GROQ_TIMEOUT_SECONDS="20"
```

The app loads `.env` automatically on startup.

## Environment Variables

You can still override `.env` values from PowerShell if needed:

```powershell
$env:GROQ_API_KEY="your_groq_api_key"
```

## Start The App

```powershell
python app.py
```

Then open:

```text
http://localhost:5000/
```

## Verify Groq Is Active

- Open the page.
- The Copilot footer will show `Groq AI is live: <model>` when the key is working.
- If Groq is not configured or the request fails, the footer will show `Demo fallback is active.`

You can also check:

```text
http://localhost:5000/health
```

It returns whether Groq is enabled for the running server.

## Example Prompts

- `What is the towing capacity?`
- `Change the color to black`
- `Show me the 360 view`
- `Does it have a panoramic sunroof?`
- `Estimate payment`

## Notes

- Groq integration is server-side only, which keeps the API key out of the client.
- If Groq returns an error or malformed output, the app falls back to the local demo logic so the Copilot still works.
