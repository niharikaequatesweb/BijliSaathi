
# ⚡ Bijli Saathi | बिजली साथी

**Your voice. Your bill. Your control.**

**Theme:** Public Infrastructure and Civic Services

## Problem Statement

Although electricity bill payment websites, mobile applications and
chatbots already exist, many rural and semi-urban consumers struggle
to use them independently due to language barriers, limited digital
literacy and unfamiliarity with digital interfaces.

## Solution

Bijli Saathi is a voice-first electricity bill assistant designed
to help users understand their electricity bills and simulate
payments through simple conversational interactions.

Our goal is not just digital payment, but digital independence.

## Key Features

- Hindi and Hinglish voice interaction
- Experimental Marwari-style expressions
- Guided conversation with automatic listening between responses
- Electricity bill lookup
- Simplified bill explanation
- Voice-guided simulated payment
- Payment confirmation and cancellation
- Simulated payment receipt
- Text and button-based fallback
- Guidance towards official human assistance

## Technology Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Python, Flask
- Speech Recognition: Web Speech API
- Voice Response: Speech Synthesis API
- Containerization: Docker and Docker Compose
- Automated Testing: GitHub Actions
- Hosting: Render

## Quick Start Using Docker

### Prerequisites

- Docker Desktop with Docker Compose
- Google Chrome recommended for voice functionality

### Clone the repository

    git clone https://github.com/niharikaequatesweb/BijliSaathi.git
    cd BijliSaathi

### Start the application

    docker compose up --build

Open the following URL in Chrome:

    http://localhost:3000

No API keys, secret credentials or environment variables are required.

### Stop the application

    docker compose down

## Run Without Docker

Python 3.12 is recommended.

    python -m pip install -r requirements.txt
    python app.py

Open http://localhost:3000.

## Demo Consumer Accounts

| Consumer Number | Units | Bill Amount | Due Date |
|---|---:|---:|---|
| 100001 | 124 | INR 750 | 10 December 2026 |
| 100002 | 240 | INR 1400 | 15 December 2026 |

All consumer records are fictional.

## How to Use

1. Open the application in Chrome.
2. Select your preferred language.
3. Click the microphone and allow microphone access.
4. Ask about your electricity bill.
5. Speak or enter a demo consumer number.
6. Ask the assistant to explain your bill.
7. Request a simulated payment.
8. Confirm or cancel the payment.
9. View the simulated receipt.

Use **Start guided conversation** to listen again after each assistant
response, or click the microphone for a single spoken turn. Hindi, Hinglish,
Marwari-style and English modes use browser speech-recognition locales; actual
recognition quality depends on the browser and its speech service.

## Example Voice Commands

- मेरा बिजली का बिल कितना है?
- मेरा बिल समझाओ।
- मुझे बिजली का बिल भरना है।
- मुझे मदद चाहिए।
- हाँ / Hao
- नहीं / Koni
- Show my electricity bill.
- Explain my bill.
- Pay my bill.
- Consumer number: “one zero zero zero zero one”
- Consumer number: “एक जीरो जीरो जीरो जीरो एक”

## Automated Testing

Run backend unit tests:

    python -m unittest discover -s tests -v

Validate JavaScript syntax (requires Node.js):

    node --check static/app.js

GitHub Actions validates the application and Docker startup
when changes are pushed to the configured branches.

## Project Structure

    BijliSaathi/
    ├── .github/
    │   └── workflows/
    │       └── ci.yml
    ├── static/
    │   ├── app.js
    │   └── style.css
    ├── templates/
    │   └── index.html
    ├── tests/
    │   └── test_app.py
    ├── app.py
    ├── Dockerfile
    ├── docker-compose.yml
    ├── requirements.txt
    ├── .env.example
    └── README.md

## Dependencies and Fallbacks

Voice recognition depends on browser compatibility, microphone
permissions and potentially internet connectivity.

If voice recognition is unavailable, users can continue using
text input and accessible action buttons.

No paid AI API or external API key is required.

Marwari-style support is experimental and uses Hindi speech
recognition with selected regional expressions.

## Security and Privacy

- No real electricity consumer information is used.
- No real financial transactions are performed.
- No UPI PIN or banking credentials are collected.
- Browser speech recognition may use external speech services.
- Payment receipts are simulated.

## Target Users

- Rural and semi-urban households
- Small shopkeepers
- Farmers
- Daily-wage workers
- Older adults
- Consumers with limited digital literacy

## Proposed Launch Plan

We propose a phased pilot targeting up to 50,000 households
across two districts in Rajasthan, subject to utility partnerships,
user testing and operational validation.

Success will be measured through:

- Independent bill payment task completion
- Reduced dependence on intermediaries
- Reduced time spent understanding and paying bills
- Improved payment timeliness
- User satisfaction and accessibility feedback

## Future Roadmap

- Electricity distribution company API integration
- Secure payment gateway integration
- Improved regional-language recognition
- Human assistance integration
- Low-bandwidth optimization
- Accessibility testing with target users

## Disclaimer

This is a Round 2 hackathon prototype. Electricity bills,
consumer accounts, payments and receipts are simulated.

No real financial transactions are performed.
