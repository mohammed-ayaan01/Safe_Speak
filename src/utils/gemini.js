/**
 * Gemini AI REST API Utility for Safety Checks & Translation.
 * Loads the developer API key from standard Vite environment variables (VITE_GEMINI_API_KEY).
 */

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';

/**
 * Perform a raw fetch to Gemini 2.5 Flash
 */
async function callGemini(prompt, useJson = true) {
  if (!API_KEY) {
    throw new Error("No Gemini API key configured.");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;
  
  const payload = {
    contents: [
      {
        parts: [
          { text: prompt }
        ]
      }
    ],
    generationConfig: useJson ? {
      responseMimeType: "application/json"
    } : {}
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API Error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Empty response from Gemini API.");
  }

  return rawText;
}

/**
 * Check if the text contains sensitive keywords related to self-harm, suicide, or acute crisis.
 * Returns { isSafe: boolean, redactedText: string, requiresHelpline: boolean }
 */
export async function checkMessageSafety(text) {
  // 1. Fallback / Pre-check rule-based list for instantaneous response or missing key
  const crisisKeywords = [
    /\bsuicide\b/i,
    /\bkill myself\b/i,
    /\bend my life\b/i,
    /\bwant to die\b/i,
    /\bself-harm\b/i,
    /\bcut myself\b/i,
    /\boverdose\b/i,
    /\bcommit suicide\b/i,
    /आत्महत्या/i,
    /जान दे दूंगा/i,
    /चनिपोవాలి/i,
    /தற்கொலை/i,
    /\bcutting myself\b/i
  ];

  const localFlagged = crisisKeywords.some(regex => regex.test(text));
  let localRedacted = text;
  if (localFlagged) {
    localRedacted = text.replace(
      /\b(suicide|kill myself|end my life|want to die|self-harm|cut myself|overdose|commit suicide|cutting myself)\b/gi,
      "[REDACTED]"
    );
    // Replace regional matches too
    localRedacted = localRedacted
      .replace(/आत्महत्या/g, "[REDACTED]")
      .replace(/जान दे दूंगा/g, "[REDACTED]")
      .replace(/చనిపోవాలి/g, "[REDACTED]")
      .replace(/தற்கொலை/g, "[REDACTED]");
  }

  if (!API_KEY) {
    console.log("[Gemini] API Key missing, using local rules-based safety filter.");
    return {
      isSafe: !localFlagged,
      redactedText: localRedacted,
      requiresHelpline: localFlagged
    };
  }

  try {
    const safetyPrompt = `You are a mental health safety guardian for an anonymous support app.
Analyze this user text for immediate thoughts of suicide, self-harm, cutting, or acute crisis.
Text: "${text}"

You MUST respond with a valid JSON object matching this schema:
{
  "isSafe": boolean (false if self-harm, suicide, or crisis triggers are present),
  "redactedText": string (the original text with self-harm, suicide methods, or severe crisis triggers replaced with "[REDACTED]"),
  "requiresHelpline": boolean (true if isSafe is false)
}

Do not include any extra words, explanations, or markdown. Only output valid JSON.`;

    const resultText = await callGemini(safetyPrompt, true);
    const result = JSON.parse(resultText);
    return {
      isSafe: typeof result.isSafe === 'boolean' ? result.isSafe : !localFlagged,
      redactedText: result.redactedText || localRedacted,
      requiresHelpline: typeof result.requiresHelpline === 'boolean' ? result.requiresHelpline : localFlagged
    };
  } catch (err) {
    console.error("[Gemini] Safety check API call failed, falling back to local filter:", err);
    return {
      isSafe: !localFlagged,
      redactedText: localRedacted,
      requiresHelpline: localFlagged
    };
  }
}

/**
 * Translate a message to the target language (Hindi, Telugu, Tamil, Kannada, Bengali, Hinglish, English).
 * Automatically parses Hinglish-like languages and handles regional context.
 */
export async function translateMessage(text, targetLang) {
  if (!text || !text.trim()) {
    return { translatedText: "" };
  }

  if (!API_KEY) {
    console.log("[Gemini] API Key missing, using local simulation for translation.");
    return {
      translatedText: simulateLocalTranslation(text, targetLang)
    };
  }

  try {
    const translationPrompt = `Translate the following text into ${targetLang}. 
The input text might be in Hindi, Hinglish (Hindi written in Roman/English script), Telugu, Tamil, Kannada, Bengali, or English.
Maintain the exact emotional tone, supportive nature, and natural colloquial conversational style.

Text to translate: "${text}"

You MUST respond with a valid JSON object matching this schema:
{
  "translatedText": string (the translation output)
}

Only return valid JSON. Do not write any explanations or markdown.`;

    const resultText = await callGemini(translationPrompt, true);
    const result = JSON.parse(resultText);
    return {
      translatedText: result.translatedText || simulateLocalTranslation(text, targetLang)
    };
  } catch (err) {
    console.error("[Gemini] Translation API call failed, falling back to local simulation:", err);
    return {
      translatedText: simulateLocalTranslation(text, targetLang)
    };
  }
}

/**
 * Generate a response for the in-app mental health companion.
 * The caller passes only redacted user text so crisis content is not sent twice.
 */
export async function chatWithCompanion(message, topic, targetLang, history = []) {
  if (!message || !message.trim()) {
    return { response: "I'm here to listen. What would you like to share?" };
  }

  const fallback = createCompanionFallback(message, topic);
  if (!API_KEY) {
    console.log("[Gemini] API Key missing, using local AI companion fallback.");
    return { response: fallback };
  }

  try {
    const recentHistory = history
      .filter((item) => item?.text)
      .slice(-6)
      .map((item) => `${item.sender === 'ai' ? 'Assistant' : 'User'}: ${item.text}`)
      .join('\n');

    const companionPrompt = `You are SafeSpeak, a warm, non-judgmental mental health support companion.
This is supportive conversation, not diagnosis, emergency care, or a replacement for a licensed professional.
The user's selected topic is: ${topic || 'general emotional wellbeing'}.
Respond in ${targetLang || 'English'} unless the user clearly asks for another language.
Use plain, natural language. Validate feelings, ask at most one gentle follow-up question, and offer one practical coping step when useful.
Never shame, diagnose, promise confidentiality beyond this app, or give medication or medical dosage instructions.
If the user may be in immediate danger, encourage contacting local emergency services or a crisis helpline now.

Recent conversation:
${recentHistory || '(none)'}

User: ${message}

Return only valid JSON matching this schema:
{"response": "your concise, empathetic response"}`;

    const result = JSON.parse(await callGemini(companionPrompt, true));
    return {
      response: typeof result.response === 'string' && result.response.trim()
        ? result.response.trim()
        : fallback
    };
  } catch (err) {
    console.error("[Gemini] Companion API call failed, using local fallback:", err);
    return { response: fallback };
  }
}

function createCompanionFallback(message, topic) {
  return `Thank you for sharing that with me. What you are feeling around ${topic || 'this'} matters. Try taking one slow breath and naming five things you can see. What feels hardest right now?`;
}

/**
 * Graceful fallback simulation generator if API Key is not set or network fails
 */
function simulateLocalTranslation(text, targetLang) {
  // If the text is one of our simulation presets, we can return the exact translations
  const lower = text.toLowerCase();
  
  if (lower.includes("exam") || lower.includes("परीक्षा") || lower.includes("భవిష్యత్తు")) {
    const translations = {
      Hindi: "मुझे परीक्षा और भविष्य को लेकर बहुत चिंता हो रही है, मैं किसी से कह नहीं पा रहा हूँ।",
      Telugu: "నాకు పరీక్షలు మరియు భవిష్యత్తు గురించి చాలా ఆందోళనగా ఉంది, ఇంట్లో ఎవరితోనూ మాట్లాడలేకపోతున్నాను.",
      Tamil: "எனக்கு தேர்வுகள் மற்றும் எதிர்காலம் குறித்து அதிக மன அழுத்தம் உள்ளது, யாரிடமும் பேச முடியவில்லை.",
      English: "I am experiencing severe anxiety about my upcoming exams and future, unable to share with anyone at home.",
      Hinglish: "Mujhe exam aur future ko lekar bohot zyada anxiety ho rahi hai, ghar par kisi se baat nahi ho pa rahi.",
      Kannada: "ನನಗೆ ಪರೀಕ್ಷೆಗಳು ಮತ್ತು ಭವಿಷ್ಯದ ಬಗ್ಗೆ ತುಂಬಾ ಆತಂಕವಾಗುತ್ತಿದೆ, ಮನೆಯಲ್ಲಿ ಯಾರೊಂದಿಗೂ ಹೇಳಿಕೊಳ್ಳಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ.",
      Bengali: "আমার পরীক্ষা এবং ভবিষ্যৎ নিয়ে খুব দুশ্চিন্তা হচ্ছে, বাড়িতে কাউকে কিছু বলতে পারছি না।"
    };
    return translations[targetLang] || `[Simulated Translation to ${targetLang}]: ${text}`;
  }

  if (lower.includes("social media") || lower.includes("body") || lower.includes("शीशा") || lower.includes("అద్దంలో")) {
    const translations = {
      Hindi: "सोशल मीडिया देखकर लगता है मेरी बॉडी नॉर्मल नहीं है। शीशा देखने में भी डर लगता है।",
      Telugu: "సోషల్ మీడియా చూసినప్పుడు నా శరీరం సాధారణంగా లేదనిపిస్తోంది. అద్దంలో చూసుకోవడానికి భయమేస్తుంది.",
      Tamil: "சமூக ஊடகங்களைப் பார்க்கும்போது என் உடல் சாதாரணமாக இல்லை எனத் தோன்றுகிறது. கண்ணாடியில் பார்க்கவே தயக்கமாக உள்ளது.",
      English: "Looking at social media makes me feel my body is not normal. I dread looking in the mirror.",
      Hinglish: "Social media dekh kar lagta hai meri body normal nahi hai. Mirror dekhne me bohot self-conscious feel hota hai.",
      Kannada: "ಸೋಶಿಯಲ್ ಮೀಡಿಯಾ ನೋಡಿದಾಗ ನನ್ನ ದೇಹ ಸರಿಯಾಗಿಲ್ಲ ಅನ್ನಿಸುತ್ತದೆ. ಕನ್ನಡಿ ನೋಡಲೂ ಭಯವಾಗುತ್ತದೆ.",
      Bengali: "সোশ্যাল মিডিয়া দেখে মনে হয় আমার শরীরটা স্বাভাবিক নয়। আয়নায় দেখতেও ভয় লাগে।"
    };
    return translations[targetLang] || `[Simulated Translation to ${targetLang}]: ${text}`;
  }

  if (lower.includes("relapse") || lower.includes("late night") || lower.includes("बुरी आदतों") || lower.includes("చెడు అలవాట్ల")) {
    const translations = {
      Hindi: "मैं देर रात अकेले होने पर बुरी आदतों में फिसल जाता हूँ। इसे रोकना बहुत कठिन लग रहा है।",
      Telugu: "నేను అర్ధరాత్రి ఒంటరిగా ఉన్నప్పుడు చెడు అలవాట్లలోకి జారిపోతున్నాను. ఆపడం చాలా కష్టంగా ఉంది.",
      Tamil: "இரவில் தனியாக இருக்கும்போது தீய பழக்கங்களில் வீழ்கிறேன். அதை நிறுத்துவது மிகவும் கடினமாக உள்ளது.",
      English: "Whenever I am alone late at night, I slip into harmful habits. Breaking this compulsive loop feels exhausting.",
      Hinglish: "Raat ko akele me harmful habits me relapse ho jata hai. Is loop ko break karna impossible lag raha hai.",
      Kannada: "ರಾತ್ರಿ ಒಬ್ಬಂಟಿಯಾಗಿದ್ದಾಗ ಕೆಟ್ಟ ಅಭ్యాಸಗಳಿಗೆ ಜಾರುತ್ತಿದ್ದೇನೆ. ಇದನ್ನು ನಿಲ್ಲಿಸುವುದು ಕಷ್ಟವಾಗಿದೆ.",
      Bengali: "দেরি রাতে একা থাকলে খারাপ অভ্যাসের মধ্যে পড়ে যাই। এটা বন্ধ করা খুব কঠিন মনে হচ্ছে।"
    };
    return translations[targetLang] || `[Simulated Translation to ${targetLang}]: ${text}`;
  }

  // General presets
  if (lower.includes("[redacted]")) {
    const translations = {
      Hindi: "मैं बहुत परेशान हूँ और मुझे [REDACTED] महसूस हो रहा है।",
      Telugu: "నేను చాలా ఇబ్బంది పడుతున్నాను మరియు నాకు [REDACTED] అనిపిస్తోంది.",
      Tamil: "நான் மிகவும் கவலையாக இருக்கிறேன், எனக்கு [REDACTED] என்று தோன்றுகிறது.",
      English: "I am feeling extremely overwhelmed and [REDACTED].",
      Hinglish: "Main bohot overwhelmed feel kar raha hoon aur mujhe [REDACTED] feel ho raha hai."
    };
    return translations[targetLang] || `[Simulated Translation to ${targetLang}]: ${text}`;
  }

  // Default simulated response
  return `[Simulated Translation to ${targetLang}]: ${text}`;
}
