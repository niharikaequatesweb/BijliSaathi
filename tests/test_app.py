import unittest
from app import app
class AppTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()
    def test_home(self):
        self.assertEqual(self.client.get('/').status_code,200)
    def test_bill(self):
        data=self.client.get('/api/bill/100001').get_json()
        self.assertEqual(data['amount'],data['energy']+data['fixed']+data['tax'])
    def test_unknown(self):
        self.assertEqual(self.client.get('/api/bill/999999').status_code,404)
    def test_payment(self):
        self.assertTrue(self.client.post('/api/payment',json={'number':'100001','confirmed':True}).get_json()['simulated'])
    def test_confirmation_required(self):
        self.assertEqual(self.client.post('/api/payment',json={'number':'100001'}).status_code,400)

    def test_all_sample_bills(self):
        for number in range(100001, 100009):
            with self.subTest(number=number):
                response = self.client.get(f'/api/bill/{number}')
                self.assertEqual(response.status_code, 200)
                data = response.get_json()
                self.assertEqual(data['amount'], data['energy'] + data['fixed'] + data['tax'])
