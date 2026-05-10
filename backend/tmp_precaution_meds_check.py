import io
from contextlib import redirect_stdout
with redirect_stdout(io.StringIO()):
    import app as app_module

client = app_module.app.test_client()
payload = {
    "message": "",
    "history": [],
    "disease": "Hypertension",
    "risk_percentage": 72,
    "lab_values": {
        "Systolic BP": "152 mmHg",
        "Diastolic BP": "96 mmHg"
    },
    "is_first_message": True
}
res = client.post('/api/precaution', json=payload)
obj = res.get_json(silent=True) or {}
print('status=', res.status_code)
med = []
for c in obj.get('precautions', []):
    if c.get('category') == 'Medication Awareness':
        for it in c.get('items', []):
            for d in it.get('details', []):
                med.append(d.get('point', ''))
print('med_points_count=', len(med))
for i, p in enumerate(med[:3], 1):
    print(f'{i}. {p}')
