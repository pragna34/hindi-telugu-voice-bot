const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const downloadBtn = document.getElementById("downloadBtn");
const transcriptText = document.getElementById("transcript");
const chatBox = document.getElementById("chatBox");

let recognition;
let isListening = false;
let isProcessing = false;
let chatLogs = JSON.parse(localStorage.getItem("chatLogs")) || [];

const API_KEY = "PASTE_YOUR_GEMINI_API_KEY_HERE";

window.onload = () => {
  chatLogs.forEach(log => addMessage(log.sender, log.message, false));
};

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = "en-IN";

  recognition.onstart = () => {
    isListening = true;
    transcriptText.innerText = "🎤 Listening...";
  };

  recognition.onresult = (event) => {
    let transcript = "";

    for (let i = event.resultIndex; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }

    transcriptText.innerText = transcript;

    if (event.results[event.results.length - 1].isFinal && !isProcessing) {
      isProcessing = true;
      handleUserInput(transcript);
    }
  };

  recognition.onerror = (event) => {
    transcriptText.innerText = "Mic error: " + event.error;
    console.log("Speech recognition error:", event.error);
    isListening = false;
    isProcessing = false;
  };

  recognition.onend = () => {
    isListening = false;
  };
} else {
  alert("Speech Recognition is not supported. Please use Google Chrome.");
}

startBtn.addEventListener("click", () => {
  if (!recognition) return;
  if (!isListening && !isProcessing) recognition.start();
});

stopBtn.addEventListener("click", () => {
  if (recognition && isListening) recognition.stop();
  transcriptText.innerText = "Stopped listening.";
  isProcessing = false;
});

async function handleUserInput(userText) {
  if (!userText.trim()) {
    isProcessing = false;
    return;
  }

  addMessage("User", userText, true);

  let botReply = await generateAIReply(userText);

  addMessage("Bot", botReply, true);
  speak(botReply, userText);

  isProcessing = false;
}

async function generateAIReply(userText) {
  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=" + API_KEY,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `
You are a friendly multilingual voice bot.

Understand Hindi, Telugu, English, and mixed Hinglish/Tenglish.
Reply in the same style as the user.
Keep answer short, simple, and voice-friendly.
Do not use markdown symbols.
Use Roman Telugu/Hindi if the user uses Roman text.
Use Telugu script if the user speaks Telugu script.
Use Hindi if the user speaks Hindi.

User: ${userText}
`
                }
              ]
            }
          ]
        })
      }
    );

    const data = await response.json();
    console.log("Gemini response:", data);

    if (!response.ok) {
      return fallbackReply(userText);
    }

    return (
      data.candidates?.[0]?.content?.parts?.[0]?.text ||
      fallbackReply(userText)
    );

  } catch (error) {
    console.log("Gemini error:", error);
    return fallbackReply(userText);
  }
}

function fallbackReply(input) {
  const text = input.toLowerCase();

  if (text.includes("hello") || text.includes("hi") || text.includes("namaste") || text.includes("नमस्ते")) {
    return "Namaste ji, meeku ela help cheyyali?";
  }

  if (text.includes("kaise") || text.includes("how are you") || text.includes("ela unnaru")) {
    return "Nenu bagunnanu ji. Meeru ela unnaru?";
  }

  if (text.includes("demo") || text.includes("kavali") || text.includes("chahiye")) {
    return "Sure ji, meeku software demo schedule chestanu.";
  }

  if (text.includes("software") || text.includes("app") || text.includes("website")) {
    return "Software gurinchi help kavala? Nenu basic details explain cheyyagalanu.";
  }

  if (text.includes("name") || text.includes("peru") || text.includes("naam")) {
    return "Naa peru Sera. Mee voice assistant ni.";
  }

  if (text.includes("thank") || text.includes("dhanyavaad")) {
    return "Welcome ji, inka emaina help kavala?";
  }

  return "Sorry ji, ippudu AI busy undi. Please malli adagandi, nenu try chestanu.";
}

function speak(text, userText = "") {
  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(text);
  const detectedLang = detectLanguage(userText + " " + text);

  speech.lang = detectedLang;
  speech.rate = 0.9;
  speech.pitch = 1;

  const voices = window.speechSynthesis.getVoices();

  if (detectedLang === "te-IN") {
    const teluguVoice = voices.find(v => v.lang === "te-IN");
    if (teluguVoice) speech.voice = teluguVoice;
  } else if (detectedLang === "hi-IN") {
    const hindiVoice = voices.find(v => v.lang === "hi-IN");
    if (hindiVoice) speech.voice = hindiVoice;
  } else {
    const indianEnglishVoice = voices.find(v => v.lang === "en-IN") || voices.find(v => v.lang === "en-US");
    if (indianEnglishVoice) speech.voice = indianEnglishVoice;
  }

  window.speechSynthesis.speak(speech);
}

function detectLanguage(text) {
  if (/[\u0C00-\u0C7F]/.test(text)) {
    return "te-IN";
  }

  if (/[\u0900-\u097F]/.test(text)) {
    return "hi-IN";
  }

  const lower = text.toLowerCase();

  const teluguWords = ["nenu", "meeru", "meeku", "kavali", "cheyyali", "chestanu", "bagunnanu", "peru", "ela"];
  const hindiWords = ["namaste", "kaise", "aap", "mujhe", "chahiye", "dhanyavaad", "kya", "hai"];

  if (teluguWords.some(word => lower.includes(word))) {
    return "te-IN";
  }

  if (hindiWords.some(word => lower.includes(word))) {
    return "hi-IN";
  }

  return "en-IN";
}

function addMessage(sender, message, save) {
  const div = document.createElement("div");
  div.classList.add("message");

  if (sender === "User") {
    div.classList.add("user");
  } else {
    div.classList.add("bot");
  }

  div.innerHTML = `<strong>${sender}:</strong> ${message}`;
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;

  if (save) {
    chatLogs.push({
      sender,
      message,
      time: new Date().toLocaleString()
    });

    localStorage.setItem("chatLogs", JSON.stringify(chatLogs));
  }
}

downloadBtn.addEventListener("click", () => {
  let textData = "";

  chatLogs.forEach(log => {
    textData += `[${log.time || ""}] ${log.sender}: ${log.message}\n`;
  });

  const blob = new Blob([textData], { type: "text/plain" });
  const link = document.createElement("a");

  link.href = URL.createObjectURL(blob);
  link.download = "conversation_logs.txt";
  link.click();
});