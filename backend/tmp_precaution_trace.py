import traceback
import app as app_module
app = app_module.app
app.config['TESTING'] = True
app.config['PROPAGATE_EXCEPTIONS'] = True
client = app.test_client()
payload = {
    'message': '',
    'history': [],
    'disease': 'Hypertension',
    'risk_percentage': 72,
    'lab_values': {'Systolic BP': '152 mmHg', 'Diastolic BP': '96 mmHg'},
    'is_first_message': True,
}
try:
    resp = client.post('/api/precaution', json=payload)
    print('status', resp.status_code)
    print((resp.get_data(as_text=True) or '')[:500])
except Exception as e:
    print('EXC_TYPE', type(e).__name__)
    print('EXC_MSG', str(e))
    traceback.print_exc()
