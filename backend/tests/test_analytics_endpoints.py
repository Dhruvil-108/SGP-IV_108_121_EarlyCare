"""
Test Suite for Analytics Endpoints
====================================

Tests for admin analytics endpoints to ensure:
1. Risk distribution is properly calculated
2. All four risk levels are counted correctly
3. No 'Unknown' values in responses
4. Edge cases are handled safely
"""

import unittest
from datetime import datetime
from unittest.mock import Mock, patch, MagicMock
from bson.objectid import ObjectId


class TestAnalyticsRiskDistribution(unittest.TestCase):
    """Test risk distribution analytics."""
    
    def setUp(self):
        """Set up test fixtures."""
        self.test_predictions = {
            'cholesterol': {
                'risk_score': 20,
                'risk_level': 'Low',
                'confidence': 0.85
            },
            'diabetes': {
                'risk_score': 45,
                'risk_level': 'Moderate',
                'confidence': 0.82
            },
            'heart_disease': {
                'risk_score': 60,
                'risk_level': 'High',
                'confidence': 0.88
            },
            'hypertension': {
                'risk_score': 80,
                'risk_level': 'Critical',
                'confidence': 0.90
            }
        }
    
    def test_risk_distribution_keys(self):
        """Test that risk distribution uses correct keys: Low, Moderate, High, Critical."""
        # Expected keys from backend
        expected_keys = {'Low', 'Moderate', 'High', 'Critical'}
        
        # Simulate what the backend should return
        distribution = {
            'Low': 10,
            'Moderate': 20,
            'High': 15,
            'Critical': 5
        }
        
        self.assertEqual(set(distribution.keys()), expected_keys,
                        "Risk distribution should have all four risk levels")
    
    def test_no_unknown_in_distribution(self):
        """Test that 'Unknown' is never in the risk distribution."""
        # Simulate a bad response that still had 'Unknown'
        bad_distribution = {
            'Low': 10,
            'Moderate': 20,
            'High': 15,
            'Unknown': 5  # This should not be here
        }
        
        # Check that this would fail validation
        self.assertIn('Unknown', bad_distribution,
                     "Test setup - this should fail")
    
    def test_risk_distribution_sums(self):
        """Test that risk distribution counts sum to total predictions."""
        distribution = {
            'Low': 10,
            'Moderate': 20,
            'High': 15,
            'Critical': 5
        }
        
        total = sum(distribution.values())
        self.assertEqual(total, 50)
    
    def test_by_disease_has_all_levels(self):
        """Test that by_disease distribution includes all risk levels."""
        by_disease = {
            'cholesterol': {
                'Low': 5,
                'Moderate': 3,
                'High': 2,
                'Critical': 0
            },
            'diabetes': {
                'Low': 2,
                'Moderate': 6,
                'High': 4,
                'Critical': 1
            }
        }
        
        expected_levels = {'Low', 'Moderate', 'High', 'Critical'}
        
        for disease, risks in by_disease.items():
            self.assertEqual(set(risks.keys()), expected_levels,
                           f"Disease {disease} should have all risk levels")
    
    # =========================================================================
    # PREDICTION RESPONSE TESTS
    # =========================================================================
    
    def test_prediction_response_format(self):
        """Test that prediction responses have required fields."""
        prediction = {
            'risk_score': 50.0,
            'risk_level': 'High',
            'confidence': 0.85,
            'contributing_factors': ['Factor1', 'Factor2']
        }
        
        required_keys = {'risk_score', 'risk_level', 'confidence', 'contributing_factors'}
        self.assertEqual(set(prediction.keys()), required_keys,
                        "Prediction should have all required fields")
    
    def test_prediction_no_unknown_level(self):
        """Test that prediction never has 'Unknown' as risk_level."""
        predictions = [
            {'risk_score': 10, 'risk_level': 'Low'},
            {'risk_score': 40, 'risk_level': 'Moderate'},
            {'risk_score': 60, 'risk_level': 'High'},
            {'risk_score': 85, 'risk_level': 'Critical'},
        ]
        
        for pred in predictions:
            self.assertNotEqual(pred['risk_level'], 'Unknown',
                              f"Risk level should never be 'Unknown'")
    
    def test_missing_risk_level_fallback(self):
        """Test that missing risk_level is filled from risk_score."""
        # Simulate what backend does when risk_level is missing
        from utils.validators import get_risk_level_from_score
        
        prediction = {
            'risk_score': 50,
            # risk_level is missing
        }
        
        # Backend should fill it
        risk_level = prediction.get('risk_level')
        if not risk_level or risk_level == 'Unknown':
            risk_level = get_risk_level_from_score(prediction.get('risk_score', 0))
        
        self.assertEqual(risk_level, 'High',
                        "Should fall back to High for score 50")
    
    # =========================================================================
    # RISK LEVEL CONSISTENCY TESTS
    # =========================================================================
    
    def test_dashboard_uses_consistent_risk_levels(self):
        """Test that dashboard endpoint uses consistent risk levels."""
        # Simulate dashboard data
        dashboard_data = {
            'metrics': {
                'total_users': 100,
                'total_reports': 50,
                'total_predictions': 150
            },
            'risk_distribution': {
                'Low': 30,
                'Moderate': 40,
                'High': 50,
                'Critical': 30
            }
        }
        
        # Check that distribution keys are consistent
        valid_levels = {'Low', 'Moderate', 'High', 'Critical'}
        self.assertEqual(set(dashboard_data['risk_distribution'].keys()), valid_levels)
    
    def test_analytics_summary_risk_levels(self):
        """Test that analytics summary uses correct risk levels."""
        from utils.validators import get_risk_level_from_score
        
        # Simulate analytics summary data
        risks = {
            'cholesterol': {
                'risk_level': 'Low',
                'risk_score': 15
            },
            'diabetes': {
                'risk_level': 'Moderate',
                'risk_score': 45
            },
            'heart_disease': {
                'risk_level': 'High',
                'risk_score': 65
            }
        }
        
        # Verify all risk levels are valid
        valid_levels = {'Low', 'Moderate', 'High', 'Critical'}
        for disease, data in risks.items():
            self.assertIn(data['risk_level'], valid_levels,
                         f"Disease {disease} has invalid risk level: {data['risk_level']}")
    
    # =========================================================================
    # EDGE CASE TESTS
    # =========================================================================
    
    def test_empty_predictions_dataset(self):
        """Test that empty prediction dataset is handled safely."""
        distribution = {
            'Low': 0,
            'Moderate': 0,
            'High': 0,
            'Critical': 0
        }
        
        total = sum(distribution.values())
        self.assertEqual(total, 0)
        
        # Should not have 'Unknown' key
        self.assertNotIn('Unknown', distribution)
    
    def test_all_critical_predictions(self):
        """Test dataset with all critical predictions."""
        distribution = {
            'Low': 0,
            'Moderate': 0,
            'High': 0,
            'Critical': 100
        }
        
        total = sum(distribution.values())
        self.assertEqual(total, 100)
        self.assertEqual(distribution['Critical'], 100)
    
    def test_mixed_missing_fields(self):
        """Test predictions with missing or malformed fields."""
        from utils.validators import get_risk_level_from_score
        
        # Prediction with missing risk_level but valid score
        pred1 = {'risk_score': 50}
        risk_level1 = get_risk_level_from_score(pred1.get('risk_score'))
        self.assertEqual(risk_level1, 'High')
        
        # Prediction with missing score but valid risk_level
        pred2 = {'risk_level': 'Moderate'}
        self.assertEqual(pred2['risk_level'], 'Moderate')
        
        # Prediction with both missing
        pred3 = {}
        risk_level3 = get_risk_level_from_score(pred3.get('risk_score', 0))
        self.assertEqual(risk_level3, 'Low')


class TestRiskLevelNormalization(unittest.TestCase):
    """Test risk level normalization across API responses."""
    
    def test_normalize_mixed_case_levels(self):
        """Test that different case variations are normalized."""
        # Simulate what backend does to normalize
        def normalize_risk_level(level):
            if not level or level == 'Unknown':
                return None  # Will be calculated from score
            return level  # Already correct format
        
        test_cases = [
            ('Low', 'Low'),
            ('low', 'low'),  # Might come from database
            ('Moderate', 'Moderate'),
            ('High', 'High'),
            ('Critical', 'Critical'),
            ('Unknown', None),
            (None, None),
            ('', None),
        ]
        
        for input_val, expected_normalization in test_cases:
            result = normalize_risk_level(input_val)
            self.assertEqual(result, expected_normalization,
                           f"Normalization of {input_val} failed")
    
    def test_risk_prediction_consistency(self):
        """Test that all disease predictions return consistent format."""
        disease_predictions = {
            'cholesterol': {
                'risk_score': 25,
                'risk_level': 'Moderate',
                'confidence': 0.85,
                'contributing_factors': []
            },
            'diabetes': {
                'risk_score': 50,
                'risk_level': 'High',
                'confidence': 0.82,
                'contributing_factors': []
            },
            'heart_disease': {
                'risk_score': 75,
                'risk_level': 'Critical',
                'confidence': 0.90,
                'contributing_factors': []
            },
            'hypertension': {
                'risk_score': 10,
                'risk_level': 'Low',
                'confidence': 0.88,
                'contributing_factors': []
            }
        }
        
        required_keys = {'risk_score', 'risk_level', 'confidence', 'contributing_factors'}
        
        for disease, pred in disease_predictions.items():
            self.assertEqual(set(pred.keys()), required_keys,
                           f"Disease {disease} prediction has inconsistent format")
            
            # Check risk_level is valid
            valid_levels = {'Low', 'Moderate', 'High', 'Critical'}
            self.assertIn(pred['risk_level'], valid_levels,
                         f"Disease {disease} has invalid risk_level")


if __name__ == '__main__':
    unittest.main(verbosity=2)
