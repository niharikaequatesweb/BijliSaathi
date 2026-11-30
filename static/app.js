'use strict';
const $ = id => document.getElementById(id);
let currentBill = null;
let awaiting = null;
let recognition = null;
let busy = false;
let generation = 0;
let paid = new Set();
let guidedConversation = false;
let pendingRequests = 0;
let pendingFollowUp = false;
let speechQueue = [];
let speechPending = false;
let speechGeneration = 0;
const hindi = () => $('language').value !== 'en';
const tr = (hi, en) => hindi() ? hi : en;
function startNextSpeech() {
  if (!speechQueue.length) {
    speechPending = false;
    maybeStartGuidedListening();
    return;
  }
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    speechQueue = [];
    speechPending = false;
    maybeStartGuidedListening();
    return;
  }
  speechPending = true;
  const text = speechQueue.shift();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = hindi() ? 'hi-IN' : 'en-IN';
  utterance.rate = 0.85;
  const token = speechGeneration;
  let finished = false;
  const finishSpeech = () => {
    if (finished || token !== speechGeneration) return;
    finished = true;
    startNextSpeech();
  };
  utterance.onend = utterance.onerror = finishSpeech;
  window.speechSynthesis.speak(utterance);
}
function speak(text) {
  speechQueue.push(text);
  if (!speechPending) startNextSpeech();
}
function cancelSpeech() {
  speechGeneration++;
  speechQueue = [];
  speechPending = false;
  window.speechSynthesis?.cancel();
}
function maybeStartGuidedListening() {
  if (!guidedConversation || speechPending || speechQueue.length || pendingRequests || recognition) return;
  window.setTimeout(() => {
    if (guidedConversation && !speechPending && !speechQueue.length && !pendingRequests && !recognition) {
      startListening();
    }
  }, 0);
}
function message(text, user = false, audio = true) {
  const node = document.createElement('div');
  node.className = 'bubble' + (user ? ' user' : '');
  node.textContent = text;
  $('messages').append(node);
  $('messages').scrollTop = $('messages').scrollHeight;
  if (!user && audio) speak(text);
}
function normalize(text) {
  return text.normalize('NFC').toLowerCase()
    .replace(/[०-९]/g, c => String('०१२३४५६७८९'.indexOf(c)))
    .replace(/[.,!?।;:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const digitWords = {
  zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4',
  five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  'जीरो': '0', 'ज़ीरो': '0', 'जिरो': '0', 'शून्य': '0',
  'एक': '1', 'दो': '2', 'तीन': '3', 'चार': '4',
  'पांच': '5', 'पाँच': '5', 'छह': '6', 'छः': '6',
  'सात': '7', 'आठ': '8', 'नौ': '9',
  ek: '1', eko: '1', do: '2', dho: '2', teen: '3',
  char: '4', chaar: '4', paanch: '5', panch: '5',
  chhe: '6', chhah: '6', saat: '7', sat: '7',
  aath: '8', aat: '8', nau: '9', no: '9'
};
Object.assign(digitWords, {
  o:'0', nil:'0', zeros:'0', zeroes:'0', jiro:'0', jeero:'0', shunya:'0',
  'जीरोज':'0','जीरोस':'0','ज़ीरोस':'0','जिरो':'0','ज़ीरो':'0','जी़रो':'0','शुन्य':'0','ओ':'0',
  'वन':'1','टू':'2','थ्री':'3','फोर':'4','फाइव':'5','सिक्स':'6','सेवन':'7','एट':'8','नाइन':'9'
});
function extractConsumerNumber(raw) {
  let text = normalize(raw).replace(/[-–—]/g,' ');
  const repeats = {double:2,triple:3,quadruple:4,'डबल':2,'डबल्':2,'ट्रिपल':3,'चार':4};
  const tokens = text.split(/\s+/);
  const runs = [];
  let sequence = '';
  const digit = t => /^\d+$/.test(t || '') ? t : digitWords[t];
  for (let i=0;i<tokens.length;i++) {
    const t=tokens[i], next=tokens[i+1];
    if ((t==='four'||t==='4'||t==='चार') && /^(zeros|zeroes|जीरो|ज़ीरो|शून्य)$/.test(next||'')) {
      sequence+='0000'; i++; continue;
    }
    if (repeats[t] && digit(next)?.length===1) {
      sequence+=digit(next).repeat(repeats[t]); i++; continue;
    }
    const d=digit(t);
    if (d!==undefined) sequence+=d;
    else { if(sequence) runs.push(sequence); sequence=''; }
  }
  if(sequence) runs.push(sequence);
  const valid=[...new Set(runs.filter(n=>n.length===6))];
  return valid.length===1 ? valid[0] : null;
}
function intentFromText(text) {
  if (/\b(human|agent|helpline|customer (?:care|service|support)|service cent(?:re|er)|speak to (?:a )?person)\b|हेल्पलाइन|सेवा केंद्र|अधिकारी|एजेंट/.test(text)) return 'help';
  if (/\b(what can you|how can you|what do you do|your services)\b|क्या कर सकते|कैसे मदद|क्या मदद/.test(text)) return 'menu';
  if (/समझ|explain|\bunits?\b|यूनिट|charge|शुल्क|samjha|samajh|क्यों|kyun|\bwhy\b|breakdown/.test(text)) return 'explain';
  if (/\b(?:do not|don't|dont|not|never)\s+(?:want to\s+)?pay\b|भुगतान नहीं|नहीं भर|मत भर/.test(text)) return 'menu';
  if (/भर|\b(pay|payment|payments|jama|bharna|paisa)\b|भुगतान|जमा|पैसे|चुकाना/.test(text)) return 'pay';
  if (/बिल|\b(bill|bills|due|kitna|kitro|check|amount)\b|कितना|कितण|कितरो|कितरा|रकम|बाकी/.test(text)) return 'bill';
  if (/\b(help|support|hello|hi|hey|namaste|madad)\b|मदद|सहायता|नमस्ते|राम राम|हेलो|हैलो/.test(text)) return 'menu';
  return null;
}
function confirmationChoice(text) {
  if (/^(?:नहीं|नही|न|no|nope|not now|cancel|nahi|nahin|koni|कोनी|मत|मत करो)(?:\s+(?:जी|please|करें))?$/.test(text)) return 'no';
  if (/^(?:हाँ|हां|हा|yes|yeah|yep|haan|han|ha|hao|हाओ|confirm|confirmed|okay|ok|ठीक है|जी|कर दो|करें)(?:\s+(?:जी|please|कर दो|करें|करना है))?$/.test(text)) return 'yes';
  return null;
}
function row(label, value) {
  const node = document.createElement('div');
  node.className = 'billrow';
  const left = document.createElement('span');
  const right = document.createElement('strong');
  left.textContent = label;
  right.textContent = value;
  node.append(left, right);
  return node;
}
function showBill() {
  const b = currentBill;
  const panel = $('bill');
  panel.replaceChildren();
  const amount = document.createElement('p');
  amount.className = 'amount';
  amount.textContent = '₹' + b.amount;
  panel.append(amount, row(tr('उपभोक्ता','Consumer'), b.number), row(tr('यूनिट','Units'), b.units), row(tr('बिजली शुल्क','Energy charge'), '₹'+b.energy), row(tr('स्थायी शुल्क','Fixed charge'), '₹'+b.fixed), row(tr('कर','Tax'), '₹'+b.tax), row(tr('अंतिम तारीख','Due date'), b.due), row(tr('डेमो स्थिति','Demo status'), paid.has(b.number) ? tr('भुगतान हुआ (डेमो)','Paid (simulated)') : tr('बकाया','Unpaid')));
  panel.hidden = false;
}
async function lookup(number) {
  const token = ++generation;
  pendingRequests++;
  pendingFollowUp = false;
  currentBill = null;
  $('bill').hidden = true;
  $('confirmation').hidden = true;
  $('receipt').hidden = true;
  try {
    const response = await fetch('/api/bill/'+encodeURIComponent(number));
    if (token !== generation) return;
    if (!response.ok) throw new Error('not found');
    const data = await response.json();
    if (token !== generation) return;
    currentBill = data;
    $('consumer').value = number;
    showBill();
    message(tr(`आपका बिल ${data.amount} रुपये है। अंतिम तारीख ${data.due} है।`, `Your bill is ${data.amount} rupees, due ${data.due}.`));
    const next = awaiting;
    awaiting = null;
    if (next === 'pay') action('pay');
    if (next === 'explain') action('explain');
    if (!next || next === 'bill') offerExplanation();
  } catch (error) {
    if (token !== generation) return;
    message(tr('बिल नहीं मिला। कृपया उपभोक्ता नंबर जांचकर फिर बताइए।','Bill not found. Please check your consumer number and try again.'));
  } finally {
    pendingRequests--;
    maybeStartGuidedListening();
  }
}
function offerExplanation() {
  pendingFollowUp = true;
  message(tr('क्या आप बिल के शुल्क समझना चाहेंगे? हाँ या नहीं बोलें।','Would you like me to explain the charges? Say yes or no.'));
}
function action(intent) {
  if (intent !== 'bill' || !currentBill) pendingFollowUp = false;
  if (intent === 'menu') {
    message(tr('नमस्ते! मैं आपका बिजली बिल देख सकता हूँ, शुल्क समझा सकता हूँ और डेमो भुगतान में मदद कर सकता हूँ। आप क्या करना चाहेंगे?', 'Hello! I can check your electricity bill, explain the charges, or help you make a simulated payment. What would you like to do?'));
    return;
  }
  if (intent === 'help') {
    awaiting = null;
    $('confirmation').hidden = true;
    message(tr('अपने बिजली विभाग की आधिकारिक हेल्पलाइन या सेवा केंद्र से संपर्क करें। यहाँ लाइव एजेंट नहीं है।','Contact your utility’s official helpline or service centre. No live agent is connected in this demo.'));
    return;
  }
  if (!currentBill) {
    awaiting = intent;
    message(tr('कृपया अपना उपभोक्ता नंबर बताइए।','Please tell me your consumer number.'));
    return;
  }
  const b = currentBill;
  if (intent === 'bill') {
    showBill();
    message(tr(`आपका बिल ${b.amount} रुपये है।`, `Your bill is ${b.amount} rupees.`));
    offerExplanation();
  } else if (intent === 'explain') {
    pendingFollowUp = false;
    message(tr(`आपने ${b.units} यूनिट बिजली इस्तेमाल की। बिजली शुल्क ${b.energy},स्थायी शुल्क ${b.fixed}, कर ${b.tax} रुपये हैं। कुल ${b.amount} रुपये। समय पर भुगतान करें। वास्तविक विलंब शुल्क विभाग से जांचें।`, `You used ${b.units} units. Energy charge: ₹${b.energy}, fixed charge: ₹${b.fixed}, tax: ₹${b.tax}. Total ₹${b.amount}. Check actual late fees with your utility.`));
  } else if (intent === 'pay') {
    pendingFollowUp = false;
    if (paid.has(b.number)) { message(tr('डेमो बिल पहले ही भरा गया है।','This demo bill is already paid.')); return; }
    $('confirmText').textContent = `Consumer ${b.number} · ₹${b.amount}`;
    $('confirmation').hidden = false;
    message(tr(`${b.amount} रुपये का नकली भुगतान करें? हाँ या नहीं बोलें।`, `Simulate payment of ${b.amount} rupees? Say yes or no.`));
  }
}
async function confirmPayment() {
  if (busy || !currentBill || $('confirmation').hidden || paid.has(currentBill.number)) return;
  busy = true;
  pendingRequests++;
  $('confirm').disabled = true;
  const number = currentBill.number;
  try {
    const response = await fetch('/api/payment', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({number,confirmed:true})});
    if (!response.ok) throw new Error('payment failed');
    const receipt = await response.json();
    paid.add(number);
    if (currentBill?.number !== number) return;
    $('confirmation').hidden = true;
    $('receipt').hidden = false;
    $('receipt').replaceChildren(row('SIMULATED RECEIPT',receipt.reference),row('Consumer',receipt.number),row('Amount','₹'+receipt.amount));
    showBill();
    message(tr('डेमो भुगतान सफल हुआ। कोई असली पैसा नहीं कटा।','Simulated payment successful. No real money was charged.'));
  } catch (error) {
    message(tr('डेमो भुगतान नहीं हुआ। फिर कोशिश करें।','Demo payment failed. Try again.'));
  } finally {
    busy = false;
    $('confirm').disabled = false;
    pendingRequests--;
    maybeStartGuidedListening();
  }
}
function cancelPayment() {
  if (busy) return;
  $('confirmation').hidden = true;
  message(tr('भुगतान रद्द किया।','Payment cancelled.'));
}
function interpret(raw) {
  const text = normalize(raw);
  if (!text) return;
  message(raw, true);
  const lang = languageCommand(text);
  if (lang) { $('language').value = lang; applyLanguage(); message(tr('भाषा बदल दी गई है। आप क्या करना चाहेंगे?', 'Language changed to English. How can I help?')); return; }
  if (!$('confirmation').hidden) {
    const choice = confirmationChoice(text);
    if (choice === 'yes') { confirmPayment(); return; }
    if (choice === 'no') { cancelPayment(); return; }
    message(tr('कृपया हाँ या नहीं बोलें।','Please say yes or no.'));
    return;
  }
  const choice = confirmationChoice(text);
  if (pendingFollowUp && choice === 'yes') {
    pendingFollowUp = false;
    action('explain');
    return;
  }
  if (pendingFollowUp && choice === 'no') {
    pendingFollowUp = false;
    message(tr('ठीक है। और कोई मदद चाहिए तो बताइए।','Okay. Let me know if you need anything else.'));
    return;
  }
  pendingFollowUp = false;
  const number = extractConsumerNumber(raw);
  const intent = intentFromText(text);
  if (number) {
    if (['bill', 'pay', 'explain'].includes(intent)) awaiting = intent;
    lookup(number);
    return;
  }
  if (intent) { action(intent); return; }
  if (awaiting && !currentBill) {
    message(tr('उपभोक्ता नंबर पूरा नहीं समझ आया। कृपया छह अंक धीरे धीरे बोलें या लिखें।','I could not catch the full consumer number. Please say all six digits slowly, or type them.'));
    return;
  }
  message(tr('माफ कीजिए, मैं समझ नहीं पाया। आप बिल देखें, बिल समझें या बिल भरें बोल सकते हैं।','Sorry, I did not understand. Try check bill, explain bill or pay bill.'));
}
$('lookup').addEventListener('submit', event => {
  event.preventDefault();
  lookup(normalize($('consumer').value));
});
$('chat').addEventListener('submit', event => {
  event.preventDefault();
  interpret($('message').value);
  $('message').value = '';
});
document.querySelectorAll('[data-action]').forEach(button => {
  button.addEventListener('click', () => action(button.dataset.action));
});
$('confirm').addEventListener('click', confirmPayment);
$('cancel').addEventListener('click', cancelPayment);
function updateGuidedButton() {
  $('guided').setAttribute('aria-pressed', String(guidedConversation));
  $('guided').textContent = guidedConversation
    ? tr('बातचीत रोकें','End guided conversation')
    : tr('निर्देशित बातचीत शुरू करें','Start guided conversation');
}
function languageCommand(text) {
  if (/^(?:english|अंग्रेजी|अंग्रेज़ी|इंग्लिश|इंग्लिश प्लीज|इंग्लिश में|english please|speak english|switch to english|अंग्रेजी में बात करो)$/.test(text)) return 'en';
  if (/^(?:hindi|हिंदी|हिन्दी|hindi please|speak hindi|switch to hindi|हिंदी में बात करो|हिंदी में)$/.test(text)) return 'hi';
  if (/^(?:hinglish|हिंग्लिश|hinglish please|switch to hinglish)$/.test(text)) return 'hinglish';
  if (/^(?:marwari|मारवाड़ी|मारवाड़ी|मारवाड़ी में|marwari please|switch to marwari)$/.test(text)) return 'mrw';
  return null;
}
function applyLanguage() {
  document.documentElement.lang = hindi() ? 'hi' : 'en';
  $('greeting').textContent = $('language').value === 'mrw' ? 'राम राम सा! थारी मदद करूं?' : tr('राम राम! मैं आपकी कैसे मदद करूँ?', 'Hello! How can I help?');
  const labels = [
    ['.brand','⚡ बिजली साथी','⚡ Bijli Saathi'],
    ['.subtitle','आपका अपना बिजली सहायक','Your personal electricity assistant'],
    ['label[for="language"]','भाषा / Language','Language / भाषा'],
    ['[data-action="bill"]','📄 बिल देखें','📄 Check bill'],
    ['[data-action="explain"]','💡 बिल समझें','💡 Explain bill'],
    ['[data-action="pay"]','₹ बिल भरें','₹ Pay bill'],
    ['[data-action="help"]','☎ मदद चाहिए','☎ Human assistance'],
    ['label[for="consumer"]','उपभोक्ता नंबर','Consumer number'],
    ['#lookup button','खोजें','Find'],
    ['.hint','नमूना उपभोक्ता नंबर: 100001 से 100008','Sample consumer numbers: 100001 to 100008'],
    ['#messages ~ form button','भेजें','Send'],
    ['#messages','', ''],
    ['#confirmation h2','डेमो भुगतान की पुष्टि','Demo payment confirmation'],
    ['#confirmation p:not(#confirmText)','असली पैसे या यूपीआई पिन की जरूरत नहीं है।','No real money or UPI PIN is required.'],
    ['#confirm','डेमो भुगतान की पुष्टि करें','Confirm simulated payment'],
    ['#cancel','रद्द करें','Cancel'],
    ['#stop','आवाज़ रोकें','Stop voice'],
    ['footer','केवल प्रोटोटाइप · काल्पनिक बिल · असली भुगतान नहीं · क्षेत्रीय आवाज़ प्रायोगिक है','Prototype only · Fictional bills · No real payments · Regional speech support is experimental']
  ];
  for (const [selector,hi,en] of labels) {
    if (selector === '#messages') continue;
    const el = document.querySelector(selector);
    if (el) el.textContent = tr(hi,en);
  }
  const heading = $('messages').previousElementSibling;
  if (heading) heading.textContent = tr('बातचीत','Conversation');
  $('message').placeholder = tr('अपना सवाल लिखें','Type your question');
  $('voiceStatus').textContent = tr('बोलने के लिए दबाएँ। भाषा चुनने के लिए English, हिंदी, Hinglish या मारवाड़ी बोलें।','Tap to speak. Say English, Hindi, Hinglish or Marwari to change language.');
  updateGuidedButton();
  if (currentBill) showBill();
}
$('language').addEventListener('change', applyLanguage);
applyLanguage();
function recognizedCommand(text) {
  return !!languageCommand(normalize(text)) || !!extractConsumerNumber(text) || !!intentFromText(normalize(text)) ||
    !!confirmationChoice(normalize(text));
}
function startListening() {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) {
    $('voiceStatus').textContent = tr('इस ब्राउज़र में आवाज़ उपलब्ध नहीं है। लिखकर या बटन से कोशिश करें।','Speech is unavailable in this browser. Use text or buttons.');
    return false;
  }
  if (recognition || speechPending || speechQueue.length || pendingRequests) return false;
  let activeRecognition;
  try {
    activeRecognition = new Speech();
  } catch (error) {
    $('voiceStatus').textContent = tr('माइक्रोफ़ोन शुरू नहीं हो सका।','Could not start the microphone.');
    return false;
  }
  activeRecognition.lang = $('language').value === 'en' || $('language').value === 'hinglish' ? 'en-IN' : 'hi-IN';
  activeRecognition.interimResults = false;
  activeRecognition.continuous = false;
  activeRecognition.maxAlternatives = 3;
  recognition = activeRecognition;
  let receivedResult = false;
  activeRecognition.onstart = () => {
    if (recognition !== activeRecognition) return;
    $('mic').classList.add('listening');
    $('voiceStatus').textContent = tr('सुन रहा हूँ…','Listening…');
  };
  activeRecognition.onresult = event => {
    if (recognition !== activeRecognition) return;
    const candidates = [];
    const firstResult = Math.min(event.resultIndex || 0, event.results.length - 1);
    for (let index = firstResult; index < event.results.length; index++) {
      const result = event.results[index];
      if (!result.isFinal) continue;
      for (let alternative = 0; alternative < result.length; alternative++) {
        const transcript = result[alternative].transcript.trim();
        if (transcript) candidates.push(transcript);
      }
    }
    const transcript = candidates.find(recognizedCommand) || candidates[0];
    if (!transcript) return;
    receivedResult = true;
    $('message').value = transcript;
    $('voiceStatus').textContent = 'Recognized: ' + transcript;
    interpret(transcript);
    $('message').value = '';
  };
  activeRecognition.onerror = event => {
    if (recognition !== activeRecognition) return;
    const errors = {
      'no-speech': tr('कोई आवाज़ नहीं मिली। कृपया फिर बोलें।','No speech detected. Please speak again.'),
      'audio-capture': tr('माइक्रोफ़ोन उपलब्ध नहीं है। डिवाइस जांचें।','Microphone not available. Check your device.'),
      'not-allowed': tr('कृपया ब्राउज़र में माइक्रोफ़ोन की अनुमति दें।','Please allow microphone access in your browser.'),
      'network': tr('आवाज़ सेवा उपलब्ध नहीं है। लिखकर कोशिश करें।','Speech service unavailable. Try typing your request.'),
      'aborted': tr('आवाज़ इनपुट रोक दिया गया।','Voice input stopped.')
    };
    $('voiceStatus').textContent = errors[event.error] || tr('आवाज़ पहचान नहीं हुई। कृपया लिखकर कोशिश करें।','Voice recognition failed. Please type your request.');
  };
  activeRecognition.onend = () => {
    if (recognition !== activeRecognition) return;
    recognition = null;
    $('mic').classList.remove('listening');
    if (receivedResult) maybeStartGuidedListening();
  };
  try {
    activeRecognition.start();
    return true;
  } catch (error) {
    if (recognition === activeRecognition) recognition = null;
    $('mic').classList.remove('listening');
    $('voiceStatus').textContent = tr('माइक्रोफ़ोन शुरू नहीं हो सका।','Could not start the microphone.');
    return false;
  }
}
$('mic').addEventListener('click', () => {
  if (recognition) return;
  cancelSpeech();
  startListening();
});
$('guided').addEventListener('click', () => {
  guidedConversation = !guidedConversation;
  updateGuidedButton();
  if (guidedConversation) {
    cancelSpeech();
    startListening();
  } else {
    const activeRecognition = recognition;
    recognition = null;
    activeRecognition?.abort();
    $('mic').classList.remove('listening');
    $('voiceStatus').textContent = tr('निर्देशित बातचीत बंद है।','Guided conversation is off.');
  }
});
$('stop').addEventListener('click', () => {
  guidedConversation = false;
  updateGuidedButton();
  const activeRecognition = recognition;
  recognition = null;
  activeRecognition?.abort();
  $('mic').classList.remove('listening');
  cancelSpeech();
  $('voiceStatus').textContent = tr('आवाज़ रोक दी गई।','Voice stopped.');
});
