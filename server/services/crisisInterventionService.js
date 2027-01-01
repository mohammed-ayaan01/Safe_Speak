// Crisis Intervention & Regional Resource Service.
// Important:
// - Never assumes a user is in India when location/region is unknown.
// - Never claims a human moderator was notified or emergency services were contacted.
// - Never invents phone numbers or diagnoses.

const REGIONAL_RESOURCES = {
  IN: [
    {
      name: 'Tele-MANAS (Govt. of India)',
      number: '14416 / 1800-891-4416',
      availability: '24/7 toll-free national tele-mental health service (verify locally)',
      tel: '14416',
      region: 'IN',
      source: 'Ministry of Health & Family Welfare, Govt. of India',
    },
    {
      name: 'National Emergency Response',
      number: '112',
      availability: '24/7 emergency assistance across India',
      tel: '112',
      region: 'IN',
      source: 'Emergency Response Support System (ERSS), India',
    },
  ],
  GLOBAL: [
    {
      name: 'Local Emergency Services',
      number: 'Your local emergency number (e.g., 112 in India/EU, 911 in US/CA, 999 in UK)',
      availability: 'For immediate physical danger',
      tel: null,
      region: 'GLOBAL',
      source: 'Standard emergency guidance',
    },
    {
      name: 'Find A Helpline (International Directory)',
      number: 'findahelpline.com',
      availability: 'Free, confidential crisis lines worldwide',
      url: 'https://findahelpline.com',
      tel: null,
      region: 'GLOBAL',
      source: 'ThroughLine / Find A Helpline directory',
    },
  ],
};

const SUPPORT_MESSAGES = {
  English: {
    high_risk:
      'It sounds like you may be going through a really difficult moment. You deserve support right now — please consider reaching out to someone you trust or a trained crisis service. This app cannot contact emergency services on your behalf.',
    elevated_self_harm:
      'We noticed words that may relate to distress or self-harm. If you or someone you know is struggling, free and confidential support is available.',
    medical_risk:
      'Health reminder: Peer chat and automated tools cannot diagnose conditions, prescribe treatment, or replace a qualified healthcare professional. Please consult a doctor or pharmacist before starting, stopping, or changing medication.',
    harassment:
      'Everyone here deserves respect and safety. If a message feels threatening or abusive, you can use Block or Report at any time to end this conversation.',
    violence_threat:
      'This message may involve a threat of harm. If anyone is in immediate danger, please contact local emergency services right away. You can also Block or Report to end the chat.',
    low_concern:
      'Taking things one step at a time is okay. If things feel heavy, consider talking with someone you trust or taking a short grounding break.',
    degraded_notice:
      'Automated contextual safety checks are temporarily unavailable; basic rule-based protections remain active.',
  },
  Hindi: {
    high_risk:
      'ऐसा लगता है कि आप बहुत कठिन समय से गुजर रहे हैं। कृपया किसी भरोसेमंद व्यक्ति या प्रशिक्षित सहायता सेवा से अभी संपर्क करें। यह ऐप आपकी ओर से आपातकालीन सेवाओं को कॉल नहीं कर सकता।',
    elevated_self_harm:
      'अगर आप या आपका कोई परिचित परेशानी में है, तो निःशुल्क और गोपनीय सहायता उपलब्ध है।',
    medical_risk:
      'स्वास्थ्य सूचना: यह चैट या AI किसी बीमारी का निदान या दवा की सलाह नहीं दे सकता। दवा शुरू करने, रोकने या बदलने से पहले डॉक्टर से सलाह लें।',
    harassment:
      'यहाँ सभी को सम्मान और सुरक्षा का अधिकार है। असुरक्षित लगने पर आप कभी भी ब्लॉक या रिपोर्ट करके चैट समाप्त कर सकते हैं।',
    violence_threat:
      'अगर किसी को तुरंत खतरा हो, तो कृपया तुरंत स्थानीय आपातकालीन सेवा से संपर्क करें।',
    low_concern:
      'धीरे-धीरे आगे बढ़ना ठीक है। अगर मन भारी लगे तो किसी भरोसेमंद व्यक्ति से बात करने का प्रयास करें।',
    degraded_notice:
      'उन्नत AI सुरक्षा जांच अभी उपलब्ध नहीं है; बुनियादी नियम-आधारित सुरक्षा सक्रिय है।',
  },
  Telugu: {
    high_risk:
      'మీరు చాలా కష్టమైన పరిస్థితిని ఎదుర్కొంటున్నట్లు అనిపిస్తోంది. దయచేసి మీకు నమ్మకమైన వ్యక్తిని లేదా శిక్షణ పొందిన సహాయ కేంద్రాన్ని వెంటనే సంప్రదించండి. ఈ యాప్ మీ తరఫున అత్యవసర సేవలను సంప్రదించలేదు.',
    elevated_self_harm:
      'మీరు లేదా మీకు తెలిసినవారు ఇబ్బందిలో ఉంటే ఉచిత, గోప్య సహాయం అందుబాటులో ఉంది.',
    medical_risk:
      'ఆరోగ్య గమనిక: ఈ చాట్ వైద్య సలహా లేదా నిర్ధారణకు ప్రత్యామ్నాయం కాదు. మందుల మార్పులకు ముందు అర్హత గల వైద్యుడిని సంప్రదించండి.',
    harassment:
      'ఇక్కడ అందరికీ గౌరవం మరియు భద్రత అవసరం. అవసరమైతే మీరు ఎప్పుడైనా బ్లాక్ లేదా రిపోర్ట్ చేయవచ్చు.',
    violence_threat:
      'తక్షణ ప్రమాదం ఉన్నట్లయితే దయచేసి వెంటనే స్థానిక అత్యవసర సేవలను సంప్రదించండి.',
    low_concern:
      'ఒక్క అడుగు చొప్పున ముందుకు వెళ్ళడం సహజం. అవసరమైతే నమ్మకమైన వారితో మాట్లాడండి.',
    degraded_notice:
      'అధునాతన AI భద్రతా తనిఖీ తాత్కాలికంగా అందుబాటులో లేదు; ప్రాథమిక నియమ ఆధారిత రక్షణ కొనసాగుతుంది.',
  },
  Tamil: {
    high_risk:
      'நீங்கள் மிகவும் கடினமான நேரத்தைக் கடந்து கொண்டிருப்பது போல் தெரிகிறது. தயவுசெய்து நம்பகமான நபர் அல்லது பயிற்சி பெற்ற உதவி மையத்தை உடனே தொடர்பு கொள்ளவும். இந்த செயலி உங்கள் சார்பாக அவசர சேவைகளைத் தொடர்பு கொள்ள முடியாது.',
    elevated_self_harm:
      'நீங்களோ அல்லது உங்களுக்குத் தெரிந்தவரோ சிரமப்பட்டால் இலவச, ரகசிய உதவி கிடைக்கிறது.',
    medical_risk:
      'மருத்துவக் குறிப்பு: இந்த அரட்டை மருத்துவ ஆலோசனைக்கு மாற்று அல்ல. மருந்துகளை மாற்றும் முன் தகுதி வாய்ந்த மருத்துவரை அணுகவும்.',
    harassment:
      'இங்கு அனைவருக்கும் மரியாதையும் பாதுகாப்பும் அவசியம். தேவைப்பட்டால் Block அல்லது Report செய்யலாம்.',
    violence_threat:
      'உடனடி ஆபத்து இருந்தால் தயவுசெய்து உடனே உள்ளூர் அவசர சேவைகளைத் தொடர்பு கொள்ளவும்.',
    low_concern:
      'படிப்படியாகச் செல்வது இயல்பு. மனம் பாரமாக இருந்தால் நம்பகமான ஒருவரிடம் பேசுங்கள்.',
    degraded_notice:
      'மேம்பட்ட AI பாதுகாப்புச் சோதனை தற்காலிகமாக கிடைக்கவில்லை; அடிப்படை விதி-அடிப்படை பாதுகாப்பு செயலில் உள்ளது.',
  },
  Hinglish: {
    high_risk:
      'Lagta hai aap bohot mushkil waqt se guzar rahe hain. Please abhi kisi trusted insaan ya trained crisis helpline se baat karein. Yeh app aapki taraf se emergency services ko contact nahi kar sakta.',
    elevated_self_harm:
      'Agar aap ya koi friend distress me hai, toh free aur confidential support available hai.',
    medical_risk:
      'Health note: Yeh peer chat ya AI medical diagnosis ya prescription ka substitute nahi hai. Dawai band karne ya badalne se pehle doctor se zaroor poochein.',
    harassment:
      'Yahan sabko respect aur safety milni chahiye. Agar koi message unsafe lage, toh aap kabhi bhi Block ya Report karke chat end kar sakte hain.',
    violence_threat:
      'Agar kisi ko immediate danger hai, toh please local emergency services ko abhi call karein.',
    low_concern:
      'Ek-ek step lena bilkul theek hai. Agar mann bhaari lage toh kisi bharosemand dost ya family member se baat karein.',
    degraded_notice:
      'AI contextual safety check abhi unavailable hai; basic rule-based protection active hai.',
  },
};

export function getCrisisResources({ region } = {}) {
  // Never assume India when region is unknown; include global guidance always.
  const normalizedRegion = typeof region === 'string' ? region.trim().toUpperCase() : '';
  if (normalizedRegion === 'IN') {
    return [...REGIONAL_RESOURCES.IN, ...REGIONAL_RESOURCES.GLOBAL];
  }
  return [...REGIONAL_RESOURCES.GLOBAL];
}

export function buildInterventionPayload({
  severityLevel,
  category,
  action,
  language = 'English',
  region,
  classificationStatus = 'classified',
}) {
  const pack = SUPPORT_MESSAGES[language] || SUPPORT_MESSAGES.English;
  let message = null;
  let resources = [];

  if (severityLevel >= 3) {
    message = category === 'violence_threat' ? pack.violence_threat : pack.high_risk;
    resources = getCrisisResources({ region });
  } else if (severityLevel === 2) {
    if (category === 'medical_risk') {
      message = pack.medical_risk;
    } else if (category === 'harassment') {
      message = pack.harassment;
    } else if (category === 'violence_threat') {
      message = pack.violence_threat;
      resources = getCrisisResources({ region });
    } else {
      message = pack.elevated_self_harm;
      resources = getCrisisResources({ region });
    }
  } else if (severityLevel === 1) {
    message = pack.low_concern;
  }

  return {
    severityLevel,
    category,
    action,
    message,
    resources,
    requiresHelpline: severityLevel >= 3 || (severityLevel === 2 && (category === 'self_harm' || category === 'violence_threat')),
    degradedNotice: classificationStatus === 'degraded_rules_only' ? pack.degraded_notice : null,
  };
}
