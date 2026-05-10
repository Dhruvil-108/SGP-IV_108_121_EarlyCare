#!/usr/bin/env python3

import sys
import os
sys.path.append(os.path.dirname(__file__))

from services.risk_predictor_optimized import RiskPredictor

def test_cholesterol_prediction():
    predictor = RiskPredictor()

    test_input = {
        'age': 48,
        'ldl': 178,
        'hdl': 40,
        'triglycerides': 210,
        'total_cholesterol': 250,
        'bmi': 30,
        'fasting_glucose': 118,
        'systolic_bp': 136,
        'family_history': 1
    }

    print("TEST INPUT:", test_input)
    result = predictor.predict_cholesterol_risk(test_input)
    print("FINAL RESULT:", result)

if __name__ == "__main__":
    test_cholesterol_prediction()