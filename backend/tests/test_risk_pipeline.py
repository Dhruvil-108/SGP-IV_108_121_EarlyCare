"""End-to-end risk assessment pipeline validation.

This test module validates the EarlyCare risk assessment flow:
- Raw extraction normalization
- Disease-specific feature filtering
- ML prediction
- Risk mapping
- Precaution API payload and response

It also includes a runnable test harness that prints a JSON summary report.
"""

import json
import os
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

# Configure import path for backend modules
sys.path.insert(0, str(Path(__file__).parent.parent))

from services.risk_predictor_optimized import RiskPredictorOptimized
from utils.validators import (
    normalize_parameters,
    get_features_for_disease,
    validate_input_for_prediction,
    get_risk_level_from_score,
)
import app as backend_app


class TestRiskPipeline(unittest.TestCase):
    """Tests covering extraction normalization, prediction, and precaution flow."""

    def setUp(self):
        self.raw_cholesterol_data = {
            "ldl": {"value": "180 mg/dL", "unit": "mg/dL"},
            "hdl": "45",
            "triglycerides": "200 mg/dL",
            "cholesterol": "220 mg/dL",
            "age": "40 years",
            "bmi": "27",
        }
        self.predictor = RiskPredictorOptimized(use_global_models=False)

    def test_normalization(self):
        """Ensure extracted values are cleaned and normalized into numeric parameters."""
        print("STEP 1 - RAW:", self.raw_cholesterol_data)
        normalized = normalize_parameters(self.raw_cholesterol_data)
        print("STEP 2 - NORMALIZED:", normalized)

        self.assertIsInstance(normalized, dict)
        self.assertGreaterEqual(len(normalized), 5)
        self.assertTrue(all(v is None or isinstance(v, float) for v in normalized.values()),
                        "All normalized values must be numeric floats or None")
        self.assertNotIn({"value": "180 mg/dL"}, list(normalized.values()),
                         "No nested objects should remain after normalization")
        self.assertNotEqual(normalized.get("ldl"), 0.0,
                            "LDL should not be filtered out as zero-only")
        self.assertNotEqual(normalized.get("hdl"), 0.0,
                            "HDL should not be filtered out as zero-only")
        self.assertNotEqual(normalized.get("triglycerides"), 0.0,
                            "Triglycerides should not be filtered out as zero-only")
        self.assertNotEqual(normalized.get("total_cholesterol"), 0.0,
                            "Total cholesterol should not be filtered out as zero-only")

        # Ensure canonical key mapping is applied
        self.assertIn("total_cholesterol", normalized,
                      "Cholesterol should canonicalize to total_cholesterol")

    def test_prediction(self):
        """Validate cholesterol prediction output is non-zero and mapped correctly."""
        normalized = normalize_parameters(self.raw_cholesterol_data)
        filtered = get_features_for_disease("cholesterol", normalized)
        valid, cleaned, error_msg = validate_input_for_prediction(filtered, "cholesterol")
        print("STEP 2 - NORMALIZED (filtered):", filtered)
        print("STEP 3 - MODEL INPUT:", cleaned)

        self.assertTrue(valid, f"Prediction input must be valid: {error_msg}")
        self.assertGreaterEqual(len([v for v in cleaned.values() if v is not None]), 4,
                                "At least four valid cholesterol features should remain")

        predictions = self.predictor.predict_all_risks(normalized, disease_type="cholesterol")
        prediction = predictions.get("cholesterol", {})
        print("STEP 4 - PREDICTION:", prediction)

        self.assertIn("score", prediction)
        self.assertIn("level", prediction)
        self.assertIn("risk_score", prediction)
        self.assertIn("risk_level", prediction)
        self.assertGreater(prediction["score"], 0.0,
                           "Risk score must not be zero for valid cholesterol input")
        self.assertGreaterEqual(prediction["score"], 0.0)
        self.assertLessEqual(prediction["score"], 100.0)
        self.assertIn(prediction["level"], {"Low", "Moderate", "High", "Critical"},
                      "Risk level must be one of the valid categories")

    def test_risk_mapping(self):
        """Verify centralized risk mapping boundaries, including 50 -> High."""
        print("STEP 5 - RISK MAPPING CHECK")
        self.assertEqual(get_risk_level_from_score(0), "Low")
        self.assertEqual(get_risk_level_from_score(24.99), "Low")
        self.assertEqual(get_risk_level_from_score(25), "Moderate")
        self.assertEqual(get_risk_level_from_score(49.99), "Moderate")
        self.assertEqual(get_risk_level_from_score(50), "High")
        self.assertEqual(get_risk_level_from_score(74.99), "High")
        self.assertEqual(get_risk_level_from_score(75), "Critical")
        self.assertEqual(get_risk_level_from_score(100), "Critical")

    def test_full_pipeline(self):
        """Run the full risk pipeline and verify the response envelope."""
        normalized = normalize_parameters(self.raw_cholesterol_data)
        predictions = self.predictor.predict_all_risks(normalized, disease_type="cholesterol")
        prediction = predictions.get("cholesterol", {})

        response = {
            "disease": "cholesterol",
            "risk_score": prediction.get("risk_score", 0.0),
            "risk_level": prediction.get("risk_level", "Unknown"),
            "extracted_parameters": prediction.get("factors", prediction.get("extracted_values", {})),
        }
        print("STEP 5 - RESPONSE:", response)

        self.assertEqual(response["disease"], "cholesterol")
        self.assertGreater(response["risk_score"], 0.0,
                           "Full pipeline must produce a non-zero risk score for the sample data")
        self.assertIn(response["risk_level"], {"Low", "Moderate", "High", "Critical"})
        self.assertIsInstance(response["extracted_parameters"], dict)
        self.assertGreater(len(response["extracted_parameters"]), 0,
                           "Extracted parameters must be included in the final response")

    def test_required_high_value_predictions(self):
        """Validate the requested high-value regression checks."""
        diabetes = self.predictor.predict_all_risks({
            "hba1c": 8.6,
            "fasting_glucose": 132,
            "postprandial_glucose": 188,
            "bmi": 29,
        }, disease_type="diabetes").get("diabetes", {})
        cholesterol = self.predictor.predict_all_risks({
            "ldl": 200,
            "hdl": 42,
            "triglycerides": 168,
            "total_cholesterol": 252,
        }, disease_type="cholesterol").get("cholesterol", {})
        hypertension = self.predictor.predict_all_risks({
            "systolic_bp": 150,
            "diastolic_bp": 92,
            "age": 54,
            "bmi": 30,
        }, disease_type="hypertension").get("hypertension", {})

        self.assertGreater(diabetes.get("score", 0), 75)
        self.assertGreater(cholesterol.get("score", 0), 70)
        self.assertGreater(hypertension.get("score", 0), 70)

    def test_precaution_flow(self):
        """Verify the precaution endpoint receives the correct payload and returns a non-empty plan."""
        client = backend_app.app.test_client()
        payload = {
            "message": "",
            "history": [],
            "disease": "cholesterol",
            "risk_percentage": 72,
            "lab_values": {
                "LDL": "180 mg/dL",
                "HDL": "45 mg/dL",
                "Triglycerides": "200 mg/dL",
                "Total Cholesterol": "220 mg/dL"
            },
            "is_first_message": True,
        }

        expected_agent_result = {
            "mode": "report",
            "disease": "cholesterol",
            "risk_level": "High",
            "risk_color": "red",
            "risk_summary": "A strong plan for elevated cholesterol and LDL of 180 mg/dL.",
            "prediction_context": "Based on your risk assessment report.",
            "precautions": [
                {
                    "category": "Diet",
                    "icon": "🥗",
                    "priority": "Immediate",
                    "priority_color": "red",
                    "items": [
                        {
                            "action": "Eat Paneer bhurji (100g) for breakfast",
                            "examples": [],
                            "avoid": [],
                            "reason": "Helps lower LDL and support heart health",
                            "impact": "High"
                        }
                    ]
                }
            ],
            "lab_value_analysis": [],
            "meal_plan": {},
            "exercise_schedule": {},
            "weekly_plan": {},
            "warning_signs": [],
            "followup_timeline": {},
            "motivational_note": "Your cholesterol score shows elevated risk, but you can improve it with focused diet and exercise.",
            "chat_starter": "Would you like a tailored meal plan for your cholesterol management?"
        }

        with patch.object(backend_app.groq_client.chat.completions, 'create', return_value=SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(expected_agent_result)))]
        )) as mock_create:
            response = client.post('/api/precaution', json=payload)
            data = response.get_json(silent=True)

            self.assertEqual(response.status_code, 200)
            self.assertIsInstance(data, dict)
            self.assertEqual(data.get('disease'), 'cholesterol')
            self.assertEqual(data.get('risk_level'), 'High')
            self.assertEqual(data.get('mode'), 'report')
            self.assertTrue(data.get('precautions'),
                            "Precaution API must return a non-empty plan")
            self.assertTrue(mock_create.called,
                            "Precaution API must invoke the agent client")


def run_all_tests():
    loader = unittest.TestLoader()
    suite = loader.loadTestsFromTestCase(TestRiskPipeline)
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)

    failed_stage = None
    issue = None
    if not result.wasSuccessful():
        failed_test = None
        if result.failures:
            failed_test = result.failures[0][0]._testMethodName
            issue = result.failures[0][1]
        elif result.errors:
            failed_test = result.errors[0][0]._testMethodName
            issue = result.errors[0][1]

        stage_map = {
            'test_normalization': 'normalization',
            'test_prediction': 'prediction',
            'test_risk_mapping': 'risk_mapping',
            'test_full_pipeline': 'prediction',
            'test_precaution_flow': 'precaution',
        }
        failed_stage = stage_map.get(failed_test, 'unknown')

    summary = {
        "status": "PASS" if result.wasSuccessful() else "FAIL",
        "failed_stage": failed_stage,
        "issue": issue or "All checks passed successfully"
    }
    print(json.dumps(summary, indent=2))
    return 0 if result.wasSuccessful() else 1


if __name__ == '__main__':
    sys.exit(run_all_tests())
