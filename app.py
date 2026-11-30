
from flask import Flask, render_template, request, jsonify
from uuid import uuid4
from datetime import datetime, timezone

app = Flask(__name__)

BILLS = {
    '100001': {
        'name': 'Demo Consumer',
        'units': 124,
        'energy': 620,
        'fixed': 100,
        'tax': 30,
        'amount': 750,
        'due': '2026-12-10'
    },
    '100002': {
        'name': 'Demo Shop',
        'units': 240,
        'energy': 1200,
        'fixed': 150,
        'tax': 50,
        'amount': 1400,
        'due': '2026-12-15'
    },
    '100003': {'name': 'Sample Farm', 'units': 310, 'energy': 1550, 'fixed': 180, 'tax': 70, 'amount': 1800, 'due': '2026-12-18'},
    '100004': {'name': 'Sample Household', 'units': 68, 'energy': 340, 'fixed': 80, 'tax': 20, 'amount': 440, 'due': '2026-12-12'},
    '100005': {'name': 'Sample Workshop', 'units': 420, 'energy': 2100, 'fixed': 250, 'tax': 100, 'amount': 2450, 'due': '2026-12-20'},
    '100006': {'name': 'Sample Household', 'units': 185, 'energy': 925, 'fixed': 120, 'tax': 45, 'amount': 1090, 'due': '2026-12-14'},
    '100007': {'name': 'Sample Kirana Shop', 'units': 95, 'energy': 475, 'fixed': 100, 'tax': 25, 'amount': 600, 'due': '2026-12-16'},
    '100008': {'name': 'Sample Household', 'units': 35, 'energy': 175, 'fixed': 75, 'tax': 10, 'amount': 260, 'due': '2026-12-22'}
}


@app.get('/')
def home():
    return render_template('index.html')


@app.get('/health')
def health():
    return jsonify(status='healthy'), 200


@app.get('/api/bill/<number>')
def bill(number):
    if number not in BILLS:
        return jsonify(error='Consumer not found'), 404

    return jsonify(number=number, **BILLS[number])


@app.post('/api/payment')
def payment():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify(error='Invalid JSON request'), 400

    number = str(data.get('number', '')).strip()

    if number not in BILLS:
        return jsonify(error='Invalid consumer number'), 400

    if data.get('confirmed') is not True:
        return jsonify(error='Payment confirmation required'), 400

    return jsonify(
        reference='DEMO-' + uuid4().hex[:10].upper(),
        amount=BILLS[number]['amount'],
        number=number,
        simulated=True,
        time=datetime.now(timezone.utc).isoformat()
    )


if __name__ == '__main__':
    app.run(
        host='0.0.0.0',
        port=3000,
        debug=False
    )
