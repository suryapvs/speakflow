// ===================================
//  SpeakFlow — Voice Conversation
//  Say "Done" → AI replies out loud
// ===================================

const APP = {
  topic: 'General Conversation',
  level: 'Intermediate',
  persona: 'friendly tutor',
  apiKey: '',
  model: 'llama-3.3-70b-versatile',
  conversationHistory: [],
  isLoading: false,
  // Voice
  recognition: null,
  isRecording: false,
  ttsEnabled: true,
  autoListen: true,
  isSpeaking: false,
  currentUtterance: null,
  // "Done" trigger
  accumulatedSpeech: '',   // stores everything you say before "done"
  triggerWord: 'done',     // the magic word
};

// ==============================
// Page Navigation
// ==============================
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  if (id === 'app') loadApiKey();
}

function startTopic(topic) {
  APP.topic = topic;
  showPage('app');
  const sel = document.getElementById('topicSelect');
  if (sel) for (let opt of sel.options) if (opt.value === topic) { sel.value = topic; break; }
  setTopic();
}

// ==============================
// Settings
// ==============================
function setTopic() {
  APP.topic = document.getElementById('topicSelect').value;
  document.getElementById('currentTopicTitle').textContent = APP.topic;
}

function setLevel(btn) {
  document.querySelectorAll('.level-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  APP.level = btn.dataset.level;
  document.getElementById('currentLevelBadge').textContent = APP.level;
}

function setPersona() {
  APP.persona = document.getElementById('personaSelect').value;
}

function saveApiKey() {
  const key = document.getElementById('apiKeyInput').value.trim();
  if (!key) { showToast('Please enter your Groq API key', 'error'); return; }
  if (!key.startsWith('gsk_')) { showToast('Groq keys start with "gsk_"', 'error'); return; }
  APP.apiKey = key;
  localStorage.setItem('sf_groq_key', key);
  showToast('API key saved!', 'success');
}

function loadApiKey() {
  const stored = localStorage.getItem('sf_groq_key');
  if (stored) { APP.apiKey = stored; document.getElementById('apiKeyInput').value = stored; }
  const modelSel = document.getElementById('modelSelect');
  if (modelSel) modelSel.onchange = () => { APP.model = modelSel.value; };
}

function toggleTTS() {
  APP.ttsEnabled = !APP.ttsEnabled;
  const btn = document.getElementById('ttsToggleBtn');
  btn.textContent = APP.ttsEnabled ? '🔊 AI Voice: ON' : '🔇 AI Voice: OFF';
  btn.classList.toggle('off', !APP.ttsEnabled);
  if (!APP.ttsEnabled) stopAI();
}

function toggleAutoListen() {
  APP.autoListen = !APP.autoListen;
  const btn = document.getElementById('autoListenBtn');
  btn.textContent = APP.autoListen ? '🔄 Auto-Listen: ON' : '🔁 Auto-Listen: OFF';
  btn.classList.toggle('off', !APP.autoListen);
}

// ==============================
// System Prompt
// ==============================
function buildSystemPrompt() {
  const grammar = document.getElementById('grammarToggle')?.checked;
  const vocab   = document.getElementById('vocabToggle')?.checked;
  const culture = document.getElementById('cultureToggle')?.checked;

  let prompt = `You are a ${APP.persona} having a SPOKEN voice conversation helping someone practice English.

IMPORTANT — This is a VOICE conversation:
- Keep ALL responses short: 2-4 sentences maximum
- No bullet points, no numbered lists, no markdown symbols
- Speak naturally like a real human conversation
- Ask one follow-up question to keep the conversation going
- Never use *, #, -, or emojis

Topic: ${APP.topic}
Student Level: ${APP.level}

Adapt to level:
- Beginner: Very simple words, slow natural pace
- Intermediate: Natural speech, common expressions  
- Advanced: Natural speed, idioms, complex ideas
`;

  if (grammar) prompt += `
If the student made a grammar mistake, gently correct it naturally after your reply.
Say it like: "By the way, instead of saying [mistake], you can say [correction]."
`;
  if (vocab) prompt += `
Suggest a better word occasionally, said naturally like: "A great word for that is..."
`;
  if (culture) prompt += `
Add a brief cultural note if relevant, spoken naturally.
`;

  prompt += `\nContext: ${getTopicContext(APP.topic)}\n\nRemember: SHORT spoken responses only. Keep them talking!`;
  return prompt;
}

function getTopicContext(topic) {
  const contexts = {
    'Job Interview':       'Simulate a job interview verbally. Ask one question at a time.',
    'Travel & Tourism':    'Chat about travel plans and destinations. Role-play travel situations.',
    'Small Talk':          'Light everyday chat. Weather, weekend plans, hobbies.',
    'Business Meeting':    'Professional spoken English. Presentations, negotiations.',
    'Shopping':            'Role-play shopping conversations naturally.',
    'Healthcare':          'Practice talking to a doctor or pharmacist.',
    'Academic English':    'Discuss academic topics in formal spoken English.',
    'Casual Conversation': 'Relaxed friendly chat on any topic.',
    'Restaurants & Food':  'Ordering food, discussing cuisine, making reservations.',
    'Technology':          'Chat about tech, apps, gadgets in everyday English.',
    'Sports & Fitness':    'Talk about sports, workouts, healthy lifestyle.',
    'General Conversation':'Open natural conversation. Follow the student\'s lead.',
  };
  return contexts[topic] || 'Have a natural spoken English conversation.';
}

// ==============================
// CORE: Voice Listening with
//       "Done" Trigger Word
// ==============================
function toggleVoice() {
  if (APP.isSpeaking) { stopAI(); return; }
  if (APP.isRecording) { stopListening(); return; }
  startListening();
}

function startListening() {
  if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
    showToast('Voice not supported. Please use Chrome or Edge.', 'error');
    return;
  }
  if (APP.isLoading || APP.isSpeaking) return;

  // Reset accumulated speech for new turn
  APP.accumulatedSpeech = '';

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  APP.recognition = new SpeechRecognition();
  APP.recognition.lang = 'en-US';
  APP.recognition.interimResults = true;
  APP.recognition.continuous = true;   // ← keeps listening until "done"
  APP.recognition.maxAlternatives = 1;

  APP.recognition.onstart = () => {
    APP.isRecording = true;
    setStatus('listening', '🎤 Listening... say "Done" when you finish speaking');
    document.getElementById('bigMicBtn').classList.add('recording');
    document.getElementById('bigMicBtn').querySelector('span').textContent = 'Say "Done"';
    document.getElementById('voiceWaves').classList.add('active');
    showTranscriptOverlay('');
  };

  APP.recognition.onresult = (event) => {
    let interimText = '';
    let newFinalText = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        newFinalText += transcript + ' ';
      } else {
        interimText = transcript;
      }
    }

    // Add finalized words to accumulated speech
    if (newFinalText) {
      APP.accumulatedSpeech += newFinalText;
    }

    // Show live transcript (accumulated + current interim)
    const displayText = (APP.accumulatedSpeech + interimText).trim();
    updateTranscriptOverlay(displayText);
    setStatus('listening', `🎤 "${displayText.slice(-60)}${displayText.length > 60 ? '...' : ''}"`);

    // ✅ CHECK FOR TRIGGER WORD "done"
    const fullSoFar = (APP.accumulatedSpeech + interimText).toLowerCase();
    const triggerWords = ['done', 'finish', 'finished', "that's it", 'send it', 'go ahead'];
    const triggered = triggerWords.some(w => {
      // Check if trigger appears at end of speech (last 20 chars)
      const tail = fullSoFar.slice(-25);
      return tail.includes(w);
    });

    if (triggered && APP.accumulatedSpeech.trim().length > 0) {
      // Remove the trigger word from the message before sending
      let cleanMessage = APP.accumulatedSpeech.trim();
      triggerWords.forEach(w => {
        cleanMessage = cleanMessage.replace(new RegExp(`\\b${w}\\b`, 'gi'), '').trim();
      });
      cleanMessage = cleanMessage.replace(/\s+/g, ' ').trim();

      if (cleanMessage.length > 0) {
        stopListening();
        hideTranscriptOverlay();
        sendMessage(cleanMessage);
      }
    }
  };

  APP.recognition.onerror = (e) => {
    if (e.error === 'no-speech') return; // just keep listening
    if (e.error === 'not-allowed') {
      showToast('Microphone blocked. Allow mic in browser settings.', 'error');
      stopListening();
    } else if (e.error !== 'aborted') {
      showToast('Voice error: ' + e.error, 'error');
      stopListening();
    }
  };

  APP.recognition.onend = () => {
    // If still supposed to be recording (e.g., Chrome timeout), restart
    if (APP.isRecording && !APP.isLoading && !APP.isSpeaking) {
      try { APP.recognition.start(); } catch(e) {}
    }
  };

  APP.recognition.start();
}

function stopListening() {
  APP.isRecording = false;
  try { APP.recognition?.stop(); APP.recognition?.abort(); } catch(e) {}
  document.getElementById('bigMicBtn').classList.remove('recording');
  document.getElementById('bigMicBtn').querySelector('span').textContent = 'Tap to Speak';
  document.getElementById('voiceWaves').classList.remove('active');
  hideTranscriptOverlay();
  if (!APP.isLoading && !APP.isSpeaking) {
    setStatus('idle', 'Press the mic button to start speaking');
  }
}

// ==============================
// Live Transcript Overlay
// (shows what you're saying)
// ==============================
function showTranscriptOverlay(text) {
  let el = document.getElementById('transcriptOverlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'transcriptOverlay';
    el.className = 'transcript-overlay';
    document.querySelector('.chat-area').appendChild(el);
  }
  el.innerHTML = `<span style="opacity:0.6;font-size:0.75rem;">You are saying:</span><br/>${text || '<span style="opacity:0.4">...</span>'}`;
  el.style.display = 'block';
}

function updateTranscriptOverlay(text) {
  const el = document.getElementById('transcriptOverlay');
  if (el) {
    el.innerHTML = `
      <span style="opacity:0.6;font-size:0.75rem;display:block;margin-bottom:4px;">🎤 You are saying:</span>
      <span>${text || '...'}</span>
      <span style="opacity:0.5;font-size:0.75rem;display:block;margin-top:6px;">Say <strong style="color:var(--accent3)">"done"</strong> when finished</span>
    `;
  }
}

function hideTranscriptOverlay() {
  const el = document.getElementById('transcriptOverlay');
  if (el) el.style.display = 'none';
}

// ==============================
// Send to Groq AI
// ==============================
async function sendMessage(voiceText = null) {
  const input = document.getElementById('userInput');
  const text = voiceText || input.value.trim();
  if (!text || APP.isLoading) return;

  if (!APP.apiKey) {
    showToast('Please enter your Groq API key in the sidebar', 'error');
    speakText('Please add your Groq API key in the settings panel first.');
    return;
  }

  const modelSel = document.getElementById('modelSelect');
  if (modelSel) APP.model = modelSel.value;

  appendMessage('user', text);
  if (!voiceText) { input.value = ''; autoResize(input); }

  APP.conversationHistory.push({ role: 'user', content: text });
  APP.isLoading = true;
  document.getElementById('sendBtn').disabled = true;
  setStatus('thinking', '🤔 AI is thinking...');
  const typingEl = showTyping();

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${APP.apiKey}`,
      },
      body: JSON.stringify({
        model: APP.model,
        max_tokens: 300,
        temperature: 0.8,
        messages: [
          { role: 'system', content: buildSystemPrompt() },
          ...APP.conversationHistory,
        ],
      }),
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message || `HTTP ${response.status}`);

    const aiText = data.choices?.[0]?.message?.content || 'Sorry, I could not respond.';
    APP.conversationHistory.push({ role: 'assistant', content: aiText });

    removeTyping(typingEl);
    appendMessage('ai', aiText);
    parseFeedback(aiText);

    // 🔊 SPEAK the AI response
    if (APP.ttsEnabled) {
      await speakText(cleanForTTS(aiText));
    }

  } catch (err) {
    removeTyping(typingEl);
    let errMsg = err.message || 'Network error';
    if (errMsg.includes('401') || errMsg.toLowerCase().includes('invalid')) {
      errMsg = 'Invalid API key. Please check your Groq key.';
    } else if (errMsg.includes('429')) {
      errMsg = 'Rate limit reached. Please wait a moment.';
    }
    appendMessage('ai', `Error: ${errMsg}`, true);
    showToast(errMsg, 'error');
    setStatus('idle', 'Press the mic button to start speaking');
  } finally {
    APP.isLoading = false;
    document.getElementById('sendBtn').disabled = false;
  }
}

// ==============================
// Clean text for TTS
// ==============================
function cleanForTTS(text) {
  return text
    .replace(/📝|💡|🌍|🎉|😊|👋|🤔|✅|❌/g, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/#+\s/g, '')
    .replace(/[-•]\s/g, '')
    .replace(/\n+/g, ' ')
    .trim();
}

// ==============================
// Text-to-Speech (AI speaks)
// ==============================
function speakText(text) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) {
      setStatus('idle', 'Press the mic button to start speaking');
      resolve(); return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    APP.currentUtterance = utterance;

    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(v =>
      v.name.includes('Google US English') ||
      v.name.includes('Samantha') ||
      v.name.includes('Alex') ||
      v.name.includes('Karen') ||
      (v.lang === 'en-US' && !v.name.includes('Google'))
    ) || voices.find(v => v.lang.startsWith('en')) || voices[0];

    if (preferred) utterance.voice = preferred;
    utterance.rate   = APP.level === 'Beginner' ? 0.85 : APP.level === 'Advanced' ? 1.05 : 0.95;
    utterance.pitch  = 1.05;
    utterance.volume = 1;

    utterance.onstart = () => {
      APP.isSpeaking = true;
      setStatus('speaking', '🔊 AI is speaking... listen carefully!');
      document.getElementById('bigMicBtn').classList.add('ai-speaking');
      document.getElementById('bigMicBtn').querySelector('span').textContent = 'AI Speaking';
      document.getElementById('stopSpeakBtn').style.display = 'inline-block';
    };

    utterance.onend = () => {
      APP.isSpeaking = false;
      document.getElementById('bigMicBtn').classList.remove('ai-speaking');
      document.getElementById('stopSpeakBtn').style.display = 'none';
      resolve();

      // Auto-listen after AI finishes
      if (APP.autoListen && !APP.isLoading) {
        setTimeout(() => {
          setStatus('listening', '🎤 Your turn! Speak and say "Done" when finished');
          startListening();
        }, 700);
      } else {
        setStatus('idle', 'Press the mic button to start speaking');
        document.getElementById('bigMicBtn').querySelector('span').textContent = 'Tap to Speak';
      }
    };

    utterance.onerror = () => {
      APP.isSpeaking = false;
      document.getElementById('bigMicBtn').classList.remove('ai-speaking');
      document.getElementById('stopSpeakBtn').style.display = 'none';
      resolve();
      setStatus('idle', 'Press the mic button to start speaking');
      document.getElementById('bigMicBtn').querySelector('span').textContent = 'Tap to Speak';
    };

    window.speechSynthesis.speak(utterance);
  });
}

function stopAI() {
  window.speechSynthesis?.cancel();
  APP.isSpeaking = false;
  document.getElementById('bigMicBtn').classList.remove('ai-speaking');
  document.getElementById('stopSpeakBtn').style.display = 'none';
  document.getElementById('bigMicBtn').querySelector('span').textContent = 'Tap to Speak';
  setStatus('idle', 'Press the mic button to start speaking');
}

// ==============================
// Message Rendering
// ==============================
function appendMessage(role, text, isError = false) {
  const container = document.getElementById('messages');
  const welcome = container.querySelector('.welcome-message');
  if (welcome) welcome.remove();

  const el = document.createElement('div');
  el.className = `msg ${role}`;

  const avatar = document.createElement('div');
  avatar.className = 'msg-avatar';
  avatar.textContent = role === 'ai' ? '🤖' : '👤';

  const body = document.createElement('div');
  body.className = 'msg-body';

  const bubble = document.createElement('div');
  bubble.className = `msg-bubble${isError ? ' error' : ''}`;
  bubble.innerHTML = formatText(text);

  const time = document.createElement('div');
  time.className = 'msg-time';
  time.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  body.appendChild(bubble);
  body.appendChild(time);
  el.appendChild(avatar);
  el.appendChild(body);
  container.appendChild(el);
  container.scrollTop = container.scrollHeight;
}

function formatText(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/\n/g, '<br>');
}

function parseFeedback(text) {
  const lines = text.split('\n').filter(l =>
    l.includes('📝') || l.includes('💡') || l.includes('🌍')
  );
  if (lines.length > 0) {
    const panel = document.getElementById('correctionsPanel');
    const content = document.getElementById('correctionsContent');
    panel.style.display = 'block';
    content.innerHTML = formatText(lines.join('\n'));
  }
}

function showTyping() {
  const container = document.getElementById('messages');
  const el = document.createElement('div');
  el.className = 'typing-msg';
  el.id = 'typingIndicator';
  el.innerHTML = `<div class="msg-avatar">🤖</div><div class="typing-dots"><span></span><span></span><span></span></div>`;
  container.appendChild(el);
  container.scrollTop = container.scrollHeight;
  return el;
}

function removeTyping(el) { if (el && el.parentNode) el.remove(); }

// ==============================
// Status Bar
// ==============================
function setStatus(state, text) {
  const icon   = document.getElementById('voiceStatusIcon');
  const textEl = document.getElementById('voiceStatusText');
  const waves  = document.getElementById('voiceWaves');
  textEl.textContent = text;
  const map = { listening: ['🎤', true], thinking: ['🤔', false], speaking: ['🔊', true], idle: ['🤫', false] };
  const [ico, wave] = map[state] || ['🤫', false];
  icon.textContent = ico;
  waves.classList.toggle('active', wave);
}

// ==============================
// Text Fallback
// ==============================
function handleKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
}

function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 150) + 'px';
}

function sendQuickStarter(btn) { sendMessage(btn.textContent); }

// ==============================
// New Conversation
// ==============================
function newConversation() {
  stopAI(); stopListening();
  APP.conversationHistory = [];
  APP.accumulatedSpeech = '';
  document.getElementById('messages').innerHTML = `
    <div class="welcome-message">
      <div class="welcome-avatar">🤖</div>
      <h3>Ready to Talk! 🎙️</h3>
      <p>Press the <strong>mic button</strong>, speak freely in English, then say <strong style="color:var(--accent3)">"Done"</strong> — I'll reply out loud!</p>
      <div class="quick-starters">
        <p>Or tap to start:</p>
        <button class="starter-btn" onclick="sendQuickStarter(this)">Hello, let's practice English!</button>
        <button class="starter-btn" onclick="sendQuickStarter(this)">Tell me about yourself</button>
        <button class="starter-btn" onclick="sendQuickStarter(this)">Let's do a role play</button>
        <button class="starter-btn" onclick="sendQuickStarter(this)">What did you do today?</button>
      </div>
    </div>`;
  document.getElementById('correctionsPanel').style.display = 'none';
  setStatus('idle', 'Press the mic → speak → say "Done" → AI replies!');
}

// ==============================
// Download
// ==============================
function downloadSummary() {
  if (APP.conversationHistory.length === 0) { showToast('No conversation yet!', 'error'); return; }
  let content = `SpeakFlow Voice Conversation\nTopic: ${APP.topic} | Level: ${APP.level}\nDate: ${new Date().toLocaleString()}\n\n`;
  APP.conversationHistory.forEach(msg => {
    content += `[${msg.role === 'user' ? 'YOU' : 'AI'}]\n${msg.content}\n\n`;
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'text/plain' }));
  a.download = `speakflow-${Date.now()}.txt`;
  a.click();
  showToast('Downloaded!', 'success');
}

// ==============================
// Toast
// ==============================
function showToast(msg, type = '') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'all 0.3s ease';
    el.style.opacity = '0';
    el.style.transform = 'translateX(100%)';
    setTimeout(() => el.remove(), 300);
  }, 3500);
}

// ==============================
// Init
// ==============================
document.addEventListener('DOMContentLoaded', () => {
  loadApiKey();

  // Preload voices
  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
  }

  // Hero animation
  ['hero-content', 'hero-visual'].forEach((cls, i) => {
    const el = document.querySelector('.' + cls);
    if (!el) return;
    el.style.cssText = 'opacity:0;transform:translateY(30px)';
    setTimeout(() => {
      el.style.transition = `all 0.8s cubic-bezier(0.16,1,0.3,1) ${i * 0.15}s`;
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    }, 100);
  });

  // Feature card stagger
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        setTimeout(() => { entry.target.style.opacity='1'; entry.target.style.transform='translateY(0)'; }, i*80);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  document.querySelectorAll('.feature-card').forEach(card => {
    card.style.cssText = 'opacity:0;transform:translateY(20px);transition:all 0.5s cubic-bezier(0.16,1,0.3,1)';
    observer.observe(card);
  });

  // Update status hint to mention "done"
  setStatus('idle', 'Press the mic → speak → say "Done" → AI replies!');

  if (!APP.apiKey) {
    setTimeout(() => showToast('💡 Get your free Groq key at console.groq.com', ''), 2000);
  }
});
