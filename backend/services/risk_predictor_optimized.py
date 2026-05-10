"""
Optimized Risk Predictor - Uses Global Model Manager + Batch Support
=============================================================================
High-performance risk prediction with:
- Global model caching (loads models once)
- Parameter standardization
- Batch prediction support
- Reduced memory footprint
- Thread-safe operations
- FIXED: Parameter normalization (Issue #1)
- FIXED: Feature filtering per disease (Issue #2)
- FIXED: Input validation (Issue #3)
- FIXED: Comprehensive debugging logs

Author: EarlyCare Team
Version: 3.1.0 (With ML Pipeline Fixes)
=============================================================================
"""

import logging
from typing import Dict, List, Tuple, Optional, Any, Union
import numpy as np
from .model_manager import get_model_manager, ModelManager
from .cholesterol_model import predict_risk as predict_cholesterol_future_risk
from .diabetes_model import predict_risk as predict_diabetes_future_risk
from .heart_disease_model import predict_risk as predict_heart_disease_future_risk
from .hypertension_model import predict_risk as predict_hypertension_future_risk
from utils.validators import (
    normalize_parameters,
    get_features_for_disease,
    validate_input_for_prediction,
    get_risk_level_from_score
)

logger = logging.getLogger(__name__)
logger.setLevel(logging.DEBUG)  # Ensure debug logs are captured


class HealthRiskAssessment:
    """Result container for individual health risk assessment."""
    
    def __init__(self, disease: str, risk_score: float, risk_level: str, 
                 risk_factors: List[str], extracted_values: Dict[str, Any]):
        self.disease = disease
        self.risk_score = risk_score
        self.risk_level = risk_level
        self.risk_factors = risk_factors
        self.extracted_values = extracted_values
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSON serialization."""
        return {
            'disease': self.disease,
            'risk_score': round(self.risk_score, 4),
            'risk_level': self.risk_level,
            'risk_factors': self.risk_factors,
            'extracted_values': {k: v for k, v in self.extracted_values.items() if v is not None}
        }


class RiskPredictorOptimized:
    """
    Optimized risk predictor using global model caching.
    
    Single instance per Flask app - uses cached models from ModelManager.
    """
    
    def __init__(self, use_global_models: bool = True):
        """
        Initialize risk predictor.
        
        Args:
            use_global_models: Use global ModelManager (recommended for production)
        """
        self.model_manager = get_model_manager() if use_global_models else None
        self.use_cached_models = use_global_models

    @staticmethod
    def _normalize_disease_type(disease_type: Optional[str]) -> Optional[str]:
        """Normalize disease label/key to internal canonical key."""
        if not disease_type:
            return None

        key = disease_type.strip().lower().replace('-', '_').replace(' ', '_')
        aliases = {
            'heart': 'heart_disease',
            'heartdisease': 'heart_disease',
            'cardiac': 'heart_disease',
            'blood_pressure': 'hypertension',
            'bp': 'hypertension',
            'cholestrol': 'cholesterol',
            'lipid': 'cholesterol',
            'lipids': 'cholesterol',
            'dyslipidemia': 'cholesterol'
        }
        return aliases.get(key, key)
    
    def predict_all_risks(
        self,
        parameters: Dict[str, Any],
        disease_type: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Predict risks for specified diseases (optimized - uses cached models).
        
        ISSUE FIXES:
        1. Parameters normalized (extract numeric values, remove garbage)
        2. Features filtered per disease (only relevant features to each model)
        3. Input validated (checked for correctness before ML inference)
        4. Comprehensive debugging logs for pipeline verification
        
        Args:
            parameters: Medical parameters (will be standardized automatically)
            disease_type: Specific disease to predict or None for all
            
        Returns:
            Dictionary with predictions for each disease
            
        Pipeline:
            Raw Input → Normalize → Filter → Validate → Predict → Risk Level
        """
        logger.info(f"="*70)
        logger.info(f"RISK PREDICTION PIPELINE STARTED")
        logger.info(f"Input parameters: {len(parameters)} raw")
        logger.debug(f"Raw input: {parameters}")
        
        # STEP 1: Normalize extracted parameters (ISSUE FIX #1)
        logger.info(f"[STEP 1] Normalizing parameters...")
        normalized_params = normalize_parameters(parameters)
        logger.info(f"[STEP 1 RESULT] Normalized: {len([v for v in normalized_params.values() if v is not None])}/{len(normalized_params)} valid")
        logger.debug(f"Normalized params: {normalized_params}")
        
        # Standardize parameters once (backward compatibility)
        std_params = ModelManager.standardize_parameters(normalized_params)
        normalized_disease = self._normalize_disease_type(disease_type)
        
        predictions = {}
        diseases = [normalized_disease] if normalized_disease else ['diabetes', 'heart_disease', 'hypertension', 'cholesterol']
        
        for disease in diseases:
            try:
                logger.info(f"\n[{disease.upper()}] Prediction starting...")
                
                # STEP 2: Filter features for this disease (ISSUE FIX #2)
                logger.info(f"[{disease.upper()}] Filtering features for {disease}...")
                filtered_params = get_features_for_disease(disease, normalized_params)
                logger.info(f"[{disease.upper()}] Filtered: {len([v for v in filtered_params.values() if v is not None])}/{len(normalized_params)} parameters")
                logger.debug(f"[{disease.upper()}] Filtered features: {filtered_params}")
                
                # STEP 3: Validate input (ISSUE FIX #3)
                logger.info(f"[{disease.upper()}] Validating input...")
                is_valid, cleaned_input, error_msg = validate_input_for_prediction(filtered_params, disease)
                if not is_valid:
                    logger.warning(f"[{disease.upper()}] Validation failed: {error_msg}")
                    predictions[disease] = {
                        'score': 0.0,
                        'level': 'Low',
                        'factors': {},
                        'risk_score': 0.0,
                        'risk_level': 'Low',
                        'risk_factors': [],
                        'extracted_values': {}
                    }
                    continue
                
                logger.info(f"[{disease.upper()}] Input validation passed: {error_msg or 'OK'}")
                logger.debug(f"[{disease.upper()}] Cleaned input: {cleaned_input}")
                
                # STEP 4: Perform prediction
                logger.info(f"[{disease.upper()}] Running ML model inference...")
                if disease == 'diabetes':
                    score, level, details = self.predict_diabetes_risk(cleaned_input)
                elif disease == 'heart_disease':
                    score, level, details = self.predict_heart_disease_risk(cleaned_input)
                elif disease == 'hypertension':
                    score, level, details = self.predict_hypertension_risk(cleaned_input)
                elif disease == 'cholesterol':
                    score, level, details = self.predict_cholesterol_risk(cleaned_input)
                else:
                    continue
                
                # STEP 5: Verify risk level mapping (ISSUE FIX #4)
                logger.info(f"[{disease.upper()}] Predicted Score: {score}")
                mapped_level = get_risk_level_from_score(score)
                if mapped_level != level:
                    logger.warning(f"[{disease.upper()}] Level mismatch: model={level}, mapped={mapped_level}")
                    level = mapped_level  # Use centralized mapping
                logger.info(f"[{disease.upper()}] Risk Level: {level}")
                
                predictions[disease] = {
                    # Canonical response keys for frontend/routes
                    'score': round(score, 4),
                    'level': level,
                    'factors': details.get('extracted_values', {}),
                    # Backward-compatible aliases
                    'risk_score': round(score, 4),
                    'risk_level': level,
                    'risk_factors': details.get('risk_factors', []),
                    'extracted_values': details.get('extracted_values', {})
                }
                logger.info(f"[{disease.upper()}] Prediction SUCCESS: {level} ({score}%)")
                
            except Exception as e:
                logger.error(f"[{disease.upper()}] ERROR: {str(e)}", exc_info=True)
                predictions[disease] = {
                    'score': 0.0,
                    'level': 'Low',
                    'factors': {},
                    'risk_score': 0.0,
                    'risk_level': 'Low',
                    'risk_factors': [f"Error: {str(e)}"],
                    'extracted_values': {}
                }
        
        logger.info(f"="*70)
        logger.info(f"RISK PREDICTION PIPELINE COMPLETED")
        logger.info(f"Predictions generated for: {', '.join(predictions.keys())}")
        logger.debug(f"Final predictions: {predictions}")
        
        return predictions

    @staticmethod
    def _pick_first(parameters: Dict[str, Any], keys: List[str]) -> Optional[Any]:
        """Return first non-null value for a list of aliases."""
        for key in keys:
            if key in parameters and parameters.get(key) is not None:
                return parameters.get(key)
        return None

    def _build_payload(self, parameters: Dict[str, Any], field_map: Dict[str, List[str]]) -> Dict[str, Any]:
        """Build model input payload by resolving alias fields from standardized params."""
        payload: Dict[str, Any] = {}
        for target_field, aliases in field_map.items():
            value = self._pick_first(parameters, aliases)
            if value is not None:
                payload[target_field] = value
        return payload

    @staticmethod
    def _format_ml_prediction(
        raw_prediction: Dict[str, Any],
        extracted_values: Dict[str, Any],
        disease: str = "Unknown"
    ) -> Tuple[float, str, Dict[str, Any]]:
        """Normalize output from future-risk model modules to shared service schema."""
        score = float(raw_prediction.get('score', raw_prediction.get('risk_score', 0.0)))
        level = str(raw_prediction.get('level', raw_prediction.get('risk_level', 'Unknown')))
        contributing = raw_prediction.get('factors', raw_prediction.get('contributing_factors', []))
        
        # ISSUE FIX #4: Ensure risk level is always valid (never "Unknown")
        if level == 'Unknown' or level not in ['Low', 'Moderate', 'High', 'Critical']:
            level = get_risk_level_from_score(score)
            logger.debug(f"[{disease.upper()}] Remapped level to {level} from score {score}")

        risk_factors: List[str] = []
        if isinstance(contributing, list):
            for item in contributing:
                if isinstance(item, dict):
                    feature = item.get('feature', 'factor')
                    impact = item.get('impact', 0)
                    risk_factors.append(f"{feature}: impact {impact}")

        logger.debug(f"[{disease.upper()}] Formatted prediction - Score: {score}, Level: {level}, Factors: {len(risk_factors)}")
        
        return score, level, {
            'extracted_values': extracted_values,
            'risk_factors': risk_factors,
            'contributing_factors': contributing,
            'confidence': float(raw_prediction.get('confidence', 0.0))
        }

    def predict_cholesterol_risk(
        self,
        parameters: Dict[str, Any]
    ) -> Tuple[float, str, Dict[str, Any]]:
        """Predict cholesterol risk using the future-risk regression model."""
        print("STEP 1 RAW INPUT:", parameters)
        
        payload = self._build_payload(parameters, {
            'ldl': ['ldl'],
            'hdl': ['hdl'],
            'triglycerides': ['triglycerides'],
            'total_cholesterol': ['total_cholesterol', 'cholesterol']
        })
        
        print("STEP 2 NORMALIZED PAYLOAD:", payload)
        print("STEP 3 FEATURES USED:", list(payload.keys()))
        
        prediction = predict_cholesterol_future_risk(payload)
        print("STEP 4 MODEL PREDICTION OUTPUT:", prediction)
        
        score, level, details = self._format_ml_prediction(prediction, payload, "cholesterol")
        print("STEP 5 FORMATTED RESULT:", {"score": score, "level": level})
        
        return score, level, details
    
    
    def predict_batch(
        self,
        patient_list: List[Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        """
        Batch predict risks for multiple patients (highly optimized).
        
        Args:
            patient_list: List of patient data dictionaries
            
        Returns:
            List of prediction results
        """
        results = []
        for patient_data in patient_list:
            predictions = self.predict_all_risks(patient_data)
            results.append({
                'patient_id': patient_data.get('patient_id'),
                'predictions': predictions
            })
        return results
    
    def predict_diabetes_risk(
        self,
        parameters: Dict[str, Any]
    ) -> Tuple[float, str, Dict[str, Any]]:
        """Predict diabetes risk using the future-risk regression model."""
        logger.debug(f"[DIABETES] Input parameters: {parameters}")
        
        payload = self._build_payload(parameters, {
            'bmi': ['bmi'],
            'hba1c': ['hba1c'],
            'fasting_glucose': ['fasting_glucose', 'glucose'],
            'postprandial_glucose': ['postprandial_glucose', 'ppbs', 'post_meal_glucose']
        })
        
        logger.debug(f"[DIABETES] Payload for model: {payload}")
        prediction = predict_diabetes_future_risk(payload)
        logger.debug(f"[DIABETES] Raw model output: {prediction}")
        
        score, level, details = self._format_ml_prediction(prediction, payload, "diabetes")
        logger.info(f"[DIABETES] Prediction result: score={score}, level={level}")
        return score, level, details
    
    def predict_heart_disease_risk(
        self,
        parameters: Dict[str, Any]
    ) -> Tuple[float, str, Dict[str, Any]]:
        """Predict heart disease risk using the future-risk regression model."""
        logger.debug(f"[HEART_DISEASE] Input parameters: {parameters}")
        
        payload = self._build_payload(parameters, {
            'age': ['age'],
            'resting_hr': ['resting_hr', 'resting_heart_rate', 'pulse_rate', 'heart_rate', 'max_heart_rate'],
            'systolic_bp': ['systolic_bp'],
            'total_cholesterol': ['total_cholesterol', 'cholesterol', 'ldl']
        })
        
        logger.debug(f"[HEART_DISEASE] Payload for model: {payload}")
        prediction = predict_heart_disease_future_risk(payload)
        logger.debug(f"[HEART_DISEASE] Raw model output: {prediction}")
        
        score, level, details = self._format_ml_prediction(prediction, payload, "heart_disease")
        logger.info(f"[HEART_DISEASE] Prediction result: score={score}, level={level}")
        return score, level, details
    
    def predict_hypertension_risk(
        self,
        parameters: Dict[str, Any]
    ) -> Tuple[float, str, Dict[str, Any]]:
        """Predict hypertension risk using the future-risk regression model."""
        logger.debug(f"[HYPERTENSION] Input parameters: {parameters}")
        
        payload = self._build_payload(parameters, {
            'age': ['age'],
            'bmi': ['bmi'],
            'systolic_bp': ['systolic_bp'],
            'diastolic_bp': ['diastolic_bp']
        })
        
        logger.debug(f"[HYPERTENSION] Payload for model: {payload}")
        prediction = predict_hypertension_future_risk(payload)
        logger.debug(f"[HYPERTENSION] Raw model output: {prediction}")
        
        score, level, details = self._format_ml_prediction(prediction, payload, "hypertension")
        logger.info(f"[HYPERTENSION] Prediction result: score={score}, level={level}")
        return score, level, details


# Keep the old class name for backward compatibility
class RiskPredictor(RiskPredictorOptimized):
    """
    Risk Predictor (keeping old name for backward compatibility).
    Uses optimized version with global model caching.
    """
    pass
