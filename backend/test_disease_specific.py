#!/usr/bin/env python
"""Quick test to verify disease-specific prediction works."""
import sys
sys.path.insert(0, '.')

from services.risk_predictor_optimized import RiskPredictorOptimized

# Initialize predictor
predictor = RiskPredictorOptimized(use_global_models=True)

# Test 1: Predict only diabetes
print("\n" + "="*70)
print("TEST 1: DIABETES ONLY")
print("="*70)
diabetes_params = {
    'hba1c': 8.6,
    'fasting_glucose': 132,
    'postprandial_glucose': 188,
    'bmi': 29
}
predictions = predictor.predict_all_risks(diabetes_params, disease_type="diabetes")
print(f"Predictions returned for diseases: {list(predictions.keys())}")
print(f"Expected: ['diabetes'], Got: {list(predictions.keys())}")
assert list(predictions.keys()) == ['diabetes'], "FAILED: Should only return diabetes"
print(f"✓ PASSED: Only diabetes returned")
print(f"Score: {predictions['diabetes']['score']}, Level: {predictions['diabetes']['level']}")

# Test 2: Predict only cholesterol
print("\n" + "="*70)
print("TEST 2: CHOLESTEROL ONLY")
print("="*70)
cholesterol_params = {
    'ldl': 200,
    'hdl': 42,
    'triglycerides': 168,
    'total_cholesterol': 252
}
predictions = predictor.predict_all_risks(cholesterol_params, disease_type="cholesterol")
print(f"Predictions returned for diseases: {list(predictions.keys())}")
print(f"Expected: ['cholesterol'], Got: {list(predictions.keys())}")
assert list(predictions.keys()) == ['cholesterol'], "FAILED: Should only return cholesterol"
print(f"✓ PASSED: Only cholesterol returned")
print(f"Score: {predictions['cholesterol']['score']}, Level: {predictions['cholesterol']['level']}")

# Test 3: Predict hypertension only
print("\n" + "="*70)
print("TEST 3: HYPERTENSION ONLY")
print("="*70)
hypertension_params = {
    'systolic_bp': 150,
    'diastolic_bp': 95,
    'age': 45,
    'bmi': 28
}
predictions = predictor.predict_all_risks(hypertension_params, disease_type="hypertension")
print(f"Predictions returned for diseases: {list(predictions.keys())}")
print(f"Expected: ['hypertension'], Got: {list(predictions.keys())}")
assert list(predictions.keys()) == ['hypertension'], "FAILED: Should only return hypertension"
print(f"✓ PASSED: Only hypertension returned")
print(f"Score: {predictions['hypertension']['score']}, Level: {predictions['hypertension']['level']}")

# Test 4: Predict all diseases (no disease_type)
print("\n" + "="*70)
print("TEST 4: ALL DISEASES (NO DISEASE_TYPE)")
print("="*70)
all_params = {
    'hba1c': 8.6,
    'fasting_glucose': 132,
    'ldl': 200,
    'systolic_bp': 150,
    'age': 45
}
predictions = predictor.predict_all_risks(all_params, disease_type=None)
print(f"Predictions returned for diseases: {list(predictions.keys())}")
expected = {'diabetes', 'heart_disease', 'hypertension', 'cholesterol'}
got = set(predictions.keys())
print(f"Expected: {expected}, Got: {got}")
assert got == expected, f"FAILED: Should return all diseases, got {got}"
print(f"✓ PASSED: All 4 diseases returned")

print("\n" + "="*70)
print("ALL TESTS PASSED! ✓")
print("="*70)
