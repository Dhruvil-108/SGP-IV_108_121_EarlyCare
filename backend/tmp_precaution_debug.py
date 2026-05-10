import io, json
from contextlib import redirect_stdout

with redirect_stdout(io.StringIO()):
    import app as app_module

client = app_module.app.test_client()
payload = {
    "message": "",
    "history": [],
    "disease": "Type 2 Diabetes",
    "risk_percentage": 68,
    "lab_values": {
        "Fasting Glucose": "148 mg/dL",
        "HbA1c": "7.2%"
    },
    "is_first_message": True
}
res = client.post('/api/precaution', json=payload)
print('status=', res.status_code)
obj = res.get_json(silent=True)
print('keys=', list(obj.keys()) if isinstance(obj, dict) else type(obj))
if isinstance(obj, dict) and 'raw' in obj:
    raw = obj['raw']
    print('raw_len=', len(raw))
    print(raw[:2200])
