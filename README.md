# SpeakFlow — AI English Conversation Practice Website

A beautiful, full-featured English conversation practice website powered by Claude AI — similar to Super Nowa but with a sleek dark design and powerful features.

---

## 🚀 Features

- **AI Conversation Partner** — Natural, engaging English conversations powered by Claude AI
- **12+ Topics** — Job Interview, Travel, Business, Casual, Shopping, Healthcare & more
- **5 Difficulty Levels** — Beginner, Elementary, Intermediate, Upper-Intermediate, Advanced
- **Real-time Grammar Corrections** — Gentle, encouraging feedback after each message
- **Vocabulary Tips** — Learn better words in context
- **Cultural Notes** — Idioms, slang, and cultural insights
- **Voice Input** — Speak using your microphone (Chrome supported)
- **Multiple AI Personas** — Friendly Tutor, Native Speaker Friend, Professional Coach, Travel Companion
- **Conversation Download** — Export your practice sessions as text files
- **Responsive Design** — Works on desktop, tablet, and mobile

---

## 📁 Project Structure

```
speak-english-ai/
├── index.html          # Main HTML (Landing + App pages)
├── css/
│   └── style.css       # Full stylesheet (dark theme, animations)
├── js/
│   └── app.js          # Application logic, API integration
└── README.md           # This file
```

---

## ⚙️ Setup & Running

### Option 1: Open Directly (Quickest)
Simply open `index.html` in your browser. **Note:** Voice input requires a local server or HTTPS.

### Option 2: Local Server (Recommended)

**Using Python:**
```bash
cd speak-english-ai
python3 -m http.server 3000
# Open http://localhost:3000
```

**Using Node.js (npx):**
```bash
cd speak-english-ai
npx serve .
# Follow the URL shown
```

**Using VS Code:**
Install the "Live Server" extension, right-click `index.html` → "Open with Live Server"

---

## 🔑 API Key Setup

1. Get your Claude API key from [console.anthropic.com](https://console.anthropic.com)
2. Open the app, go to the conversation page
3. Paste your key in the **API Key** field in the sidebar
4. Click **Save Key** — it's stored in your browser's localStorage only

**No backend required!** The app calls the Claude API directly from the browser.

> ⚠️ For production deployment, you should use a backend proxy to keep your API key secure. See the "Production Deployment" section below.

---

## 🌐 Production Deployment

For a real website, avoid exposing your API key in the browser. Set up a simple proxy:

### Node.js/Express Backend Example

```javascript
// server.js
const express = require('express');
const fetch = require('node-fetch');
const app = express();
app.use(express.json());
app.use(express.static('.'));

app.post('/api/chat', async (req, res) => {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.CLAUDE_API_KEY,  // From environment variable
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(req.body),
  });
  const data = await response.json();
  res.json(data);
});

app.listen(3000);
```

Then in `js/app.js`, change the fetch URL from:
```javascript
'https://api.anthropic.com/v1/messages'
```
to:
```javascript
'/api/chat'
```
And remove the `x-api-key` header.

---

## 🎨 Customization

### Change Colors
Edit CSS variables in `css/style.css`:
```css
:root {
  --accent: #6c63ff;    /* Main purple accent */
  --accent2: #ff6584;   /* Pink accent */
  --accent3: #43e97b;   /* Green accent */
  --bg: #09090f;        /* Background */
  --surface: #12121c;   /* Card surface */
}
```

### Add New Topics
In `index.html`, add an `<option>` to the `#topicSelect`:
```html
<option value="Your Topic">🎯 Your Topic</option>
```

In `js/app.js`, add context in `getTopicContext()`:
```javascript
'Your Topic': 'Description of what to practice in this topic.',
```

### Change AI Model
In `js/app.js`, update the model field:
```javascript
model: 'claude-opus-4-6',  // Change to claude-haiku-4-5-20251001 for faster/cheaper
```

---

## 🛠️ Tech Stack

- **Frontend:** Vanilla HTML, CSS, JavaScript (no frameworks needed)
- **AI:** Claude API (Anthropic) — claude-opus-4-6
- **Fonts:** Syne (display) + DM Sans (body) via Google Fonts
- **Voice:** Web Speech API (built into Chrome/Edge)
- **Storage:** localStorage (API key only)

---

## 📱 Browser Support

| Browser | Chat | Voice Input |
|---------|------|-------------|
| Chrome | ✅ | ✅ |
| Edge | ✅ | ✅ |
| Firefox | ✅ | ❌ |
| Safari | ✅ | Partial |

---

## 📄 License

MIT License — Free to use, modify, and distribute.

---

## 🤝 Contributing

Feel free to fork, improve, and submit pull requests!

---

Built with ❤️ using Claude AI
