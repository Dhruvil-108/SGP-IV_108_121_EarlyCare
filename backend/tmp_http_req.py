import requests
payload = {
  'message':'',
  'history':[],
  'disease':'Hypertension',
  'risk_percentage':72,
  'lab_values': {'Systolic BP':'152 mmHg','Diastolic BP':'96 mmHg'},
  'is_first_message': True
}
r = requests.post('http://localhost:5000/api/precaution', json=payload, timeout=120)
print('status', r.status_code)
print(r.text[:300])
