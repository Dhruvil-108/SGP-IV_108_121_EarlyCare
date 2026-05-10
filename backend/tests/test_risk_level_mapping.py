"""
Test Suite for Risk Level Mapping
===================================

Comprehensive tests for the centralized get_risk_level_from_score() function.
Ensures consistent risk categorization across the entire EarlyCare system.

Tests cover:
1. Basic risk level mapping (0-100 range)
2. Edge cases (null, NaN, negative, >100)
3. Boundary conditions
4. Integration with disease models
"""

import unittest
import math
import sys
from pathlib import Path

# Add backend path to imports
sys.path.insert(0, str(Path(__file__).parent.parent))

from utils.validators import get_risk_level_from_score


class TestRiskLevelMapping(unittest.TestCase):
    """Test the centralized risk level mapping function."""
    
    # =========================================================================
    # BASIC RISK LEVEL MAPPING TESTS
    # =========================================================================
    
    def test_low_risk_minimum(self):
        """Test score 0 maps to Low."""
        self.assertEqual(get_risk_level_from_score(0), "Low")
    
    def test_low_risk_below_threshold(self):
        """Test scores below 25 map to Low."""
        for score in [1, 5, 10, 15, 20, 24.9]:
            self.assertEqual(get_risk_level_from_score(score), "Low",
                           f"Score {score} should map to Low")
    
    def test_moderate_risk_range(self):
        """Test scores in range [25, 50) map to Moderate."""
        for score in [25, 26, 30, 40, 45, 49.9]:
            self.assertEqual(get_risk_level_from_score(score), "Moderate",
                           f"Score {score} should map to Moderate")
    
    def test_high_risk_range(self):
        """Test scores in range [50, 75) map to High."""
        for score in [50, 51, 60, 70, 74.9]:
            self.assertEqual(get_risk_level_from_score(score), "High",
                           f"Score {score} should map to High")
    
    def test_critical_risk_range(self):
        """Test scores in range [75, 100] map to Critical."""
        for score in [75, 76, 80, 90, 100]:
            self.assertEqual(get_risk_level_from_score(score), "Critical",
                           f"Score {score} should map to Critical")
    
    # =========================================================================
    # EDGE CASE TESTS
    # =========================================================================
    
    def test_none_value(self):
        """Test None maps to Low."""
        self.assertEqual(get_risk_level_from_score(None), "Low")
    
    def test_nan_value(self):
        """Test NaN maps to Low."""
        self.assertEqual(get_risk_level_from_score(float('nan')), "Low")
    
    def test_negative_value_clamped(self):
        """Test negative values are clamped to 0 and map to Low."""
        for score in [-100, -50, -1]:
            self.assertEqual(get_risk_level_from_score(score), "Low",
                           f"Score {score} should be clamped and map to Low")
    
    def test_over_100_clamped(self):
        """Test values > 100 are clamped to 100 and map to Critical."""
        for score in [101, 150, 200, 1000]:
            self.assertEqual(get_risk_level_from_score(score), "Critical",
                           f"Score {score} should be clamped and map to Critical")
    
    def test_string_value(self):
        """Test string values that can be converted to float."""
        self.assertEqual(get_risk_level_from_score("50"), "High")
        self.assertEqual(get_risk_level_from_score("25"), "Moderate")
    
    def test_string_value_invalid(self):
        """Test invalid string values map to Low."""
        self.assertEqual(get_risk_level_from_score("invalid"), "Low")
        self.assertEqual(get_risk_level_from_score("abc"), "Low")
    
    def test_empty_string(self):
        """Test empty string maps to Low."""
        self.assertEqual(get_risk_level_from_score(""), "Low")
    
    # =========================================================================
    # BOUNDARY CONDITION TESTS
    # =========================================================================
    
    def test_boundary_25(self):
        """Test boundary at 25 (Low -> Moderate transition)."""
        self.assertEqual(get_risk_level_from_score(24.99), "Low")
        self.assertEqual(get_risk_level_from_score(25), "Moderate")
        self.assertEqual(get_risk_level_from_score(25.01), "Moderate")
    
    def test_boundary_50(self):
        """Test boundary at 50 (Moderate -> High transition)."""
        self.assertEqual(get_risk_level_from_score(49.99), "Moderate")
        self.assertEqual(get_risk_level_from_score(50), "High")
        self.assertEqual(get_risk_level_from_score(50.01), "High")
    
    def test_boundary_75(self):
        """Test boundary at 75 (High -> Critical transition)."""
        self.assertEqual(get_risk_level_from_score(74.99), "High")
        self.assertEqual(get_risk_level_from_score(75), "Critical")
        self.assertEqual(get_risk_level_from_score(75.01), "Critical")
    
    # =========================================================================
    # REAL-WORLD SCENARIO TESTS
    # =========================================================================
    
    def test_issue_reproduction_50_percent(self):
        """
        Test the original issue: 50% risk score should map to 'High', not 'Unknown'.
        Issue: Risk scores (e.g., 50%) were being labeled as "Unknown Risk" instead of proper categories.
        """
        result = get_risk_level_from_score(50)
        self.assertEqual(result, "High",
                        "Score 50% should map to 'High', not 'Unknown'")
        self.assertNotEqual(result, "Unknown",
                           "Result should never be 'Unknown'")
    
    def test_all_valid_outputs(self):
        """
        Test that the function NEVER returns 'Unknown' or other invalid values.
        It must always return one of: Low, Moderate, High, Critical
        """
        valid_levels = {"Low", "Moderate", "High", "Critical"}
        test_scores = [None, float('nan'), -100, 0, 25, 50, 75, 100, 150, 
                      "invalid", "", -1, 50.5, 74.9, 75.1]
        
        for score in test_scores:
            result = get_risk_level_from_score(score)
            self.assertIn(result, valid_levels,
                         f"Score {score} returned invalid level: {result}")
    
    def test_glucose_risk_scenario(self):
        """
        Simulate a diabetes risk prediction scenario.
        Normal -> Warning -> Critical progression.
        """
        # Normal glucose level (low risk)
        self.assertEqual(get_risk_level_from_score(15), "Low")
        
        # Elevated but not critical (moderate risk)
        self.assertEqual(get_risk_level_from_score(40), "Moderate")
        
        # High glucose (high risk)
        self.assertEqual(get_risk_level_from_score(60), "High")
        
        # Very high glucose (critical risk)
        self.assertEqual(get_risk_level_from_score(85), "Critical")
    
    def test_heart_disease_risk_progression(self):
        """
        Simulate heart disease risk assessment progression.
        """
        # Low risk: patient with good health markers
        self.assertEqual(get_risk_level_from_score(10), "Low")
        
        # Moderate: early warning signs
        self.assertEqual(get_risk_level_from_score(35), "Moderate")
        
        # High: significant risk factors present
        self.assertEqual(get_risk_level_from_score(62), "High")
        
        # Critical: immediate intervention needed
        self.assertEqual(get_risk_level_from_score(95), "Critical")
    
    # =========================================================================
    # CONSISTENCY TESTS
    # =========================================================================
    
    def test_consistency_across_calls(self):
        """Test that the function returns consistent results across multiple calls."""
        score = 50
        result1 = get_risk_level_from_score(score)
        result2 = get_risk_level_from_score(score)
        result3 = get_risk_level_from_score(score)
        
        self.assertEqual(result1, result2)
        self.assertEqual(result2, result3)
    
    def test_monotonic_risk_increase(self):
        """
        Test that risk levels increase monotonically with score.
        If score_a < score_b, then risk_level(score_a) <= risk_level(score_b)
        """
        risk_order = ["Low", "Moderate", "High", "Critical"]
        
        # Test some sample points
        test_pairs = [
            (10, 30),   # Low -> Moderate
            (30, 60),   # Moderate -> High
            (60, 80),   # High -> Critical
            (0, 100),   # Low -> Critical
        ]
        
        for score_a, score_b in test_pairs:
            level_a = get_risk_level_from_score(score_a)
            level_b = get_risk_level_from_score(score_b)
            
            idx_a = risk_order.index(level_a)
            idx_b = risk_order.index(level_b)
            
            self.assertLessEqual(idx_a, idx_b,
                               f"Risk should increase: {score_a} ({level_a}) -> {score_b} ({level_b})")
    
    # =========================================================================
    # TYPE CONVERSION TESTS
    # =========================================================================
    
    def test_int_input(self):
        """Test that integer inputs are handled correctly."""
        self.assertEqual(get_risk_level_from_score(50), "High")
        self.assertEqual(get_risk_level_from_score(0), "Low")
        self.assertEqual(get_risk_level_from_score(100), "Critical")
    
    def test_float_input(self):
        """Test that float inputs are handled correctly."""
        self.assertEqual(get_risk_level_from_score(50.5), "High")
        self.assertEqual(get_risk_level_from_score(24.999), "Low")
        self.assertEqual(get_risk_level_from_score(75.0001), "Critical")
    
    def test_scientific_notation(self):
        """Test that scientific notation is handled correctly."""
        self.assertEqual(get_risk_level_from_score(5e1), "High")  # 50
        self.assertEqual(get_risk_level_from_score(1e2), "Critical")  # 100


class TestRiskLevelIntegration(unittest.TestCase):
    """Integration tests with disease models."""
    
    def test_cholesterol_model_integration(self):
        """
        Test that the centralized function works with cholesterol model.
        Cholesterol model uses get_risk_level_from_score via _risk_level().
        """
        from services.cholesterol_model import CholesterolRiskModel
        
        model = CholesterolRiskModel()
        
        # Test _risk_level method uses centralized function
        self.assertEqual(model._risk_level(0), "Low")
        self.assertEqual(model._risk_level(50), "High")
        self.assertEqual(model._risk_level(100), "Critical")
    
    def test_diabetes_model_integration(self):
        """Test that the centralized function works with diabetes model."""
        from services.diabetes_model import DiabetesRiskModel
        
        model = DiabetesRiskModel()
        
        # Test _risk_level method uses centralized function
        self.assertEqual(model._risk_level(25), "Moderate")
        self.assertEqual(model._risk_level(75), "Critical")
    
    def test_heart_disease_model_integration(self):
        """Test that the centralized function works with heart disease model."""
        from services.heart_disease_model import HeartDiseaseRiskModel
        
        model = HeartDiseaseRiskModel()
        
        # Test _risk_level method uses centralized function
        self.assertEqual(model._risk_level(10), "Low")
        self.assertEqual(model._risk_level(60), "High")
    
    def test_hypertension_model_integration(self):
        """Test that the centralized function works with hypertension model."""
        from services.hypertension_model import HypertensionRiskModel
        
        model = HypertensionRiskModel()
        
        # Test _risk_level method uses centralized function
        self.assertEqual(model._risk_level(40), "Moderate")
        self.assertEqual(model._risk_level(85), "Critical")


class TestRiskLevelDocumentation(unittest.TestCase):
    """Test that all risk levels are properly documented."""
    
    def test_function_has_docstring(self):
        """Test that get_risk_level_from_score has proper documentation."""
        self.assertIsNotNone(get_risk_level_from_score.__doc__)
        self.assertIn("0–25", get_risk_level_from_score.__doc__)
        self.assertIn("Low", get_risk_level_from_score.__doc__)
        self.assertIn("Moderate", get_risk_level_from_score.__doc__)
        self.assertIn("High", get_risk_level_from_score.__doc__)
        self.assertIn("Critical", get_risk_level_from_score.__doc__)


if __name__ == '__main__':
    # Run with verbose output
    unittest.main(verbosity=2)
