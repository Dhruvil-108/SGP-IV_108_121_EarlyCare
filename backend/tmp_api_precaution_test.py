import io
import traceback
from contextlib import redirect_stdout, redirect_stderr

payload = {
    'disease': 'Type 2 Diabetes',
    'risk_percentage': 68,
    'lab_values': {
        'Fasting Glucose': '148 mg/dL',
        'HbA1c': '7.2%'
    },
    'is_first_message': True,
    'message': '',
    'history': []
}

try:
    noise_out = io.StringIO()
    noise_err = io.StringIO()
    with redirect_stdout(noise_out), redirect_stderr(noise_err):
        from app import app
        client = app.test_client()
        response = client.post('/api/precaution', json=payload)
        response_json = response.get_json(silent=True)

    print(f"STATUS_CODE: {response.status_code}")
    print(f"RESPONSE_JSON_TYPE: {type(response_json)}")
    print("RAW_PREVIEW:")
    if isinstance(response_json, dict) and ('raw' in response_json):
        raw_value = response_json.get('raw')
        print('' if raw_value is None else str(raw_value)[:1800])
    else:
        print('[raw not present]')
except Exception:
    print('EXCEPTION:')
    traceback.print_exc()
