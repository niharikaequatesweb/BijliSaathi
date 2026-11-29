'use strict';
const $ = id => document.getElementById(id);
let currentBill = null;
let awaiting = null;
let recognition = null;
let busy = false;
let generation = 0;
let paid = new Set();
const hindi = () => $('language').value !== 'en';
const tr = (hi, en) => hindi() ? hi : en;
function speak(text) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = hindi() ? 'hi-IN' : 'en-IN';
  utterance.rate = 0.85;
  window.speechSynthesis.speak(utterance);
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
  return text.toLowerCase().replace(/[०-९]/g, c => String('०१२३४५६७८९'.indexOf(c))).trim();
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
  panel.append(amount, row('Consumer', b.number), row('Units', b.units), row('Energy charge', '₹'+b.energy), row('Fixed charge', '₹'+b.fixed), row('Tax', '₹'+b.tax), row('Due date', b.due), row('Demo status', paid.has(b.number) ? 'Paid (simulated)' : 'Unpaid'));
  panel.hidden = false;
}
async function lookup(number) {
  const token = ++generation;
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
  } catch (error) {
    if (token !== generation) return;
    message(tr('बिल नहीं मिला। डेमो नंबर 100001 या 100002 डालें।','Bill unavailable. Try demo number 100001 or 100002.'));
  }
}
function action(intent) {
  if (intent === 'help') {
    awaiting = null;
    $('confirmation').hidden = true;
    message(tr('अपने बिजली विभाग की आधिकारिक हेल्पलाइन या सेवा केंद्र से संपर्क करें। यहाँ लाइव एजेंट नहीं है।','Contact your utility’s official helpline or service centre. No live agent is connected in this demo.'));
    return;
  }
  if (!currentBill) {
    awaiting = intent;
    message(tr('अपना उपभोक्ता नंबर बोलें या लिखें। डेमो नंबर 100001 है।','Say or enter your consumer number. Demo number: 100001.'));
    return;
  }
  const b = currentBill;
  if (intent === 'bill') {
    showBill();
    message(tr(`आपका बिल ${b.amount} रुपये है।`, `Your bill is ${b.amount} rupees.`));
  } else if (intent === 'explain') {
    message(tr(`आपने ${b.units} यूनिट बिजली इस्तेमाल की। बिजली शुल्क ${b.energy},स्थायी शुल्क ${b.fixed}, कर ${b.tax} रुपये हैं। कुल ${b.amount} रुपये। समय पर भुगतान करें। वास्तविक विलंब शुल्क विभाग से जांचें।`, `You used ${b.units} units. Energy charge: ₹${b.energy}, fixed charge: ₹${b.fixed}, tax: ₹${b.tax}. Total ₹${b.amount}. Check actual late fees with your utility.`));
  } else if (intent === 'pay') {
    if (paid.has(b.number)) { message(tr('डेमो बिल पहले ही भरा गया है।','This demo bill is already paid.')); return; }
    $('confirmText').textContent = `Consumer ${b.number} · ₹${b.amount}`;
    $('confirmation').hidden = false;
    message(tr(`${b.amount} रुपये का नकली भुगतान करें? हाँ या नहीं बोलें।`, `Simulate payment of ${b.amount} rupees? Say yes or no.`));
  }
}
async function confirmPayment() {
  if (busy || !currentBill || $('confirmation').hidden || paid.has(currentBill.number)) return;
  busy = true;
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
  if (!$('confirmation').hidden) {
    if (/^(हाँ|हां|हा|hao|हाओ|yes|haan|ha|confirm)[.!।]?$/.test(text)) { confirmPayment(); return; }
    if (/^(नहीं|नही|no|koni|कोनी|cancel|nahi)[.!।]?$/.test(text)) { cancelPayment(); return; }
  }
  const number = text.match(/\b\d{6}\b/);
  if (number) { lookup(number[0]); return; }
  if (/मदद|help|agent|सहायता/.test(text)) action('help');
  else if (/समझ|explain|unit|यूनिट|charge|शुल्क|samjha/.test(text)) action('explain');
  else if (/भर|pay|payment|भुगतान|jama|जमा/.test(text)) action('pay');
  else if (/बिल|bill|due|कितना|kitna|कितण/.test(text)) action('bill');
  else message(tr('मैं बिल देखने, समझने और डेमो भुगतान में मदद कर सकता हूँ।','I can show, explain and simulate paying your bill.'));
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
$('language').addEventListener('change', () => {
  $('greeting').textContent = $('language').value === 'mrw' ? 'राम राम सा! थारी मदद करूं?' : tr('राम राम! मैं आपकी कैसे मदद करूँ?','Hello! How can I help?');
});
$('mic').addEventListener('click', () => {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Speech) { $('voiceStatus').textContent = 'Speech unavailable. Use text or buttons.'; return; }
  if (recognition) return;
  window.speechSynthesis?.cancel();
  recognition = new Speech();
  recognition.lang = hindi() ? 'hi-IN' : 'en-IN';
  recognition.interimResults = false;
  recognition.onstart = () => {
    $('mic').classList.add('listening');
    $('voiceStatus').textContent = tr('सुन रहा हूँ…','Listening…');
  };
  recognition.onresult = event => interpret(event.results[0][0].transcript);
  recognition.onerror = () => { $('voiceStatus').textContent = 'Voice unavailable. Please type or tap.'; };
  recognition.onend = () => {
    recognition = null;
    $('mic').classList.remove('listening');
  };
  try { recognition.start(); } catch (error) { recognition = null; $('voiceStatus').textContent = 'Microphone unavailable.'; }
});
$('stop').addEventListener('click', () => {
  recognition?.abort();
  window.speechSynthesis?.cancel();
  $('voiceStatus').textContent = 'Voice stopped';
});
